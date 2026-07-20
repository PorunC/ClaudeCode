import type { HookEvent } from '../../entrypoints/agentSdkTypes.js'
import { isHookAttachmentMessage } from '../../domain/conversation/messageRules.js'
import type {
  AssistantMessage,
  Message,
  NormalizedMessage,
  NormalizedUserMessage,
  ProgressMessage,
} from '../../types/message.js'

type HookAttachmentWithName = {
  type: 'attachment'
  attachment: {
    type: string
    toolUseID: string
    hookEvent: HookEvent
    hookName?: string
  }
}

export type IndexedToolUse = {
  type: 'tool_use'
  id: string
  name: string
  input: unknown
}

export type MessageLookups = {
  siblingToolUseIDs: Map<string, Set<string>>
  progressMessagesByToolUseID: Map<string, ProgressMessage[]>
  inProgressHookCounts: Map<string, Map<HookEvent, number>>
  resolvedHookCounts: Map<string, Map<HookEvent, number>>
  toolResultByToolUseID: Map<string, NormalizedMessage>
  toolUseByToolUseID: Map<string, IndexedToolUse>
  normalizedMessageCount: number
  resolvedToolUseIDs: Set<string>
  erroredToolUseIDs: Set<string>
}

export const EMPTY_LOOKUPS: MessageLookups = {
  siblingToolUseIDs: new Map(),
  progressMessagesByToolUseID: new Map(),
  inProgressHookCounts: new Map(),
  resolvedHookCounts: new Map(),
  toolResultByToolUseID: new Map(),
  toolUseByToolUseID: new Map(),
  normalizedMessageCount: 0,
  resolvedToolUseIDs: new Set(),
  erroredToolUseIDs: new Set(),
}

export const EMPTY_STRING_SET: ReadonlySet<string> = Object.freeze(
  new Set<string>(),
)

export function getToolUseID(message: NormalizedMessage): string | null {
  switch (message.type) {
    case 'attachment':
      if (isHookAttachmentMessage(message)) {
        return message.attachment.toolUseID
      }
      return null
    case 'assistant':
      if (message.message.content[0]?.type !== 'tool_use') {
        return null
      }
      return message.message.content[0].id
    case 'user':
      if (message.sourceToolUseID) {
        return message.sourceToolUseID
      }
      if (message.message.content[0]?.type !== 'tool_result') {
        return null
      }
      return message.message.content[0].tool_use_id
    case 'progress':
      return message.toolUseID
    case 'system':
      return message.subtype === 'informational'
        ? (message.toolUseID ?? null)
        : null
  }
}

function getInProgressHookCount(
  messages: NormalizedMessage[],
  toolUseID: string,
  hookEvent: HookEvent,
): number {
  let result = 0
  for (const message of messages) {
    if (
      message.type === 'progress' &&
      message.data.type === 'hook_progress' &&
      message.data.hookEvent === hookEvent &&
      message.parentToolUseID === toolUseID
    ) {
      result += 1
    }
  }
  return result
}

function getResolvedHookCount(
  messages: NormalizedMessage[],
  toolUseID: string,
  hookEvent: HookEvent,
): number {
  const uniqueHookNames = new Set(
    messages
      .filter(
        (message): message is NormalizedMessage & HookAttachmentWithName =>
          isHookAttachmentMessage(message) &&
          message.attachment.toolUseID === toolUseID &&
          message.attachment.hookEvent === hookEvent,
      )
      .map(message => message.attachment.hookName),
  )
  return uniqueHookNames.size
}

export function hasUnresolvedHooks(
  messages: NormalizedMessage[],
  toolUseID: string,
  hookEvent: HookEvent,
): boolean {
  return (
    getInProgressHookCount(messages, toolUseID, hookEvent) >
    getResolvedHookCount(messages, toolUseID, hookEvent)
  )
}

export function getToolResultIDs(
  normalizedMessages: NormalizedMessage[],
): Record<string, boolean> {
  return Object.fromEntries(
    normalizedMessages.flatMap(message =>
      message.type === 'user' &&
      message.message.content[0]?.type === 'tool_result'
        ? [
            [
              message.message.content[0].tool_use_id,
              message.message.content[0].is_error ?? false,
            ],
          ]
        : ([] as [string, boolean][]),
    ),
  )
}

export function getSiblingToolUseIDs(
  message: NormalizedMessage,
  messages: Message[],
): Set<string> {
  const toolUseID = getToolUseID(message)
  if (!toolUseID) return new Set()

  const unnormalizedMessage = messages.find(
    (candidate): candidate is AssistantMessage =>
      candidate.type === 'assistant' &&
      candidate.message.content.some(
        content => content.type === 'tool_use' && content.id === toolUseID,
      ),
  )
  if (!unnormalizedMessage) return new Set()

  const messageID = unnormalizedMessage.message.id
  const siblingMessages = messages.filter(
    (candidate): candidate is AssistantMessage =>
      candidate.type === 'assistant' && candidate.message.id === messageID,
  )
  return new Set(
    siblingMessages.flatMap(candidate =>
      candidate.message.content
        .filter(content => content.type === 'tool_use')
        .map(content => content.id),
    ),
  )
}

export function buildMessageLookups(
  normalizedMessages: NormalizedMessage[],
  messages: Message[],
): MessageLookups {
  const toolUseIDsByMessageID = new Map<string, Set<string>>()
  const toolUseIDToMessageID = new Map<string, string>()
  const toolUseByToolUseID = new Map<string, IndexedToolUse>()
  for (const message of messages) {
    if (message.type !== 'assistant') continue
    const id = message.message.id
    let toolUseIDs = toolUseIDsByMessageID.get(id)
    if (!toolUseIDs) {
      toolUseIDs = new Set()
      toolUseIDsByMessageID.set(id, toolUseIDs)
    }
    for (const content of message.message.content) {
      if (content.type === 'tool_use') {
        toolUseIDs.add(content.id)
        toolUseIDToMessageID.set(content.id, id)
        toolUseByToolUseID.set(content.id, content)
      }
    }
  }

  const siblingToolUseIDs = new Map<string, Set<string>>()
  for (const [toolUseID, messageID] of toolUseIDToMessageID) {
    siblingToolUseIDs.set(toolUseID, toolUseIDsByMessageID.get(messageID)!)
  }

  const progressMessagesByToolUseID = new Map<string, ProgressMessage[]>()
  const inProgressHookCounts = new Map<string, Map<HookEvent, number>>()
  const resolvedHookNames = new Map<string, Map<HookEvent, Set<string>>>()
  const toolResultByToolUseID = new Map<string, NormalizedMessage>()
  const resolvedToolUseIDs = new Set<string>()
  const erroredToolUseIDs = new Set<string>()

  for (const message of normalizedMessages) {
    if (message.type === 'progress') {
      const toolUseID = message.parentToolUseID
      const existing = progressMessagesByToolUseID.get(toolUseID)
      if (existing) existing.push(message)
      else progressMessagesByToolUseID.set(toolUseID, [message])

      if (message.data.type === 'hook_progress') {
        const hookEvent = message.data.hookEvent
        let byHookEvent = inProgressHookCounts.get(toolUseID)
        if (!byHookEvent) {
          byHookEvent = new Map()
          inProgressHookCounts.set(toolUseID, byHookEvent)
        }
        byHookEvent.set(hookEvent, (byHookEvent.get(hookEvent) ?? 0) + 1)
      }
    }

    if (message.type === 'user') {
      for (const content of message.message.content) {
        if (content.type === 'tool_result') {
          toolResultByToolUseID.set(content.tool_use_id, message)
          resolvedToolUseIDs.add(content.tool_use_id)
          if (content.is_error) erroredToolUseIDs.add(content.tool_use_id)
        }
      }
    }

    if (message.type === 'assistant') {
      for (const content of message.message.content) {
        if (
          'tool_use_id' in content &&
          typeof (content as { tool_use_id: string }).tool_use_id === 'string'
        ) {
          resolvedToolUseIDs.add(
            (content as { tool_use_id: string }).tool_use_id,
          )
        }
        if ((content.type as string) === 'advisor_tool_result') {
          const result = content as {
            tool_use_id: string
            content: { type: string }
          }
          if (result.content.type === 'advisor_tool_result_error') {
            erroredToolUseIDs.add(result.tool_use_id)
          }
        }
      }
    }

    if (isHookAttachmentMessage(message)) {
      const toolUseID = message.attachment.toolUseID
      const hookEvent = message.attachment.hookEvent as HookEvent
      const hookName = message.attachment.hookName
      if (hookName !== undefined) {
        let byHookEvent = resolvedHookNames.get(toolUseID)
        if (!byHookEvent) {
          byHookEvent = new Map()
          resolvedHookNames.set(toolUseID, byHookEvent)
        }
        let names = byHookEvent.get(hookEvent)
        if (!names) {
          names = new Set()
          byHookEvent.set(hookEvent, names)
        }
        names.add(hookName)
      }
    }
  }

  const resolvedHookCounts = new Map<string, Map<HookEvent, number>>()
  for (const [toolUseID, byHookEvent] of resolvedHookNames) {
    const countMap = new Map<HookEvent, number>()
    for (const [hookEvent, names] of byHookEvent) {
      countMap.set(hookEvent, names.size)
    }
    resolvedHookCounts.set(toolUseID, countMap)
  }

  const lastMessage = messages.at(-1)
  const lastAssistantMessageID =
    lastMessage?.type === 'assistant' ? lastMessage.message.id : undefined
  for (const message of normalizedMessages) {
    if (message.type !== 'assistant') continue
    if (message.message.id === lastAssistantMessageID) continue
    for (const content of message.message.content) {
      if (
        (content.type === 'server_tool_use' ||
          content.type === 'mcp_tool_use') &&
        !resolvedToolUseIDs.has((content as { id: string }).id)
      ) {
        const id = (content as { id: string }).id
        resolvedToolUseIDs.add(id)
        erroredToolUseIDs.add(id)
      }
    }
  }

  return {
    siblingToolUseIDs,
    progressMessagesByToolUseID,
    inProgressHookCounts,
    resolvedHookCounts,
    toolResultByToolUseID,
    toolUseByToolUseID,
    normalizedMessageCount: normalizedMessages.length,
    resolvedToolUseIDs,
    erroredToolUseIDs,
  }
}

export function buildSubagentLookups(
  messages: { message: AssistantMessage | NormalizedUserMessage }[],
): { lookups: MessageLookups; inProgressToolUseIDs: Set<string> } {
  const toolUseByToolUseID = new Map<string, IndexedToolUse>()
  const resolvedToolUseIDs = new Set<string>()
  const toolResultByToolUseID = new Map<
    string,
    NormalizedUserMessage & { type: 'user' }
  >()

  for (const { message } of messages) {
    if (message.type === 'assistant') {
      for (const content of message.message.content) {
        if (content.type === 'tool_use') {
          toolUseByToolUseID.set(content.id, content as IndexedToolUse)
        }
      }
    } else if (message.type === 'user') {
      for (const content of message.message.content) {
        if (content.type === 'tool_result') {
          resolvedToolUseIDs.add(content.tool_use_id)
          toolResultByToolUseID.set(content.tool_use_id, message)
        }
      }
    }
  }

  const inProgressToolUseIDs = new Set<string>()
  for (const id of toolUseByToolUseID.keys()) {
    if (!resolvedToolUseIDs.has(id)) inProgressToolUseIDs.add(id)
  }
  return {
    lookups: {
      ...EMPTY_LOOKUPS,
      toolUseByToolUseID,
      resolvedToolUseIDs,
      toolResultByToolUseID,
    },
    inProgressToolUseIDs,
  }
}

export function getSiblingToolUseIDsFromLookup(
  message: NormalizedMessage,
  lookups: MessageLookups,
): ReadonlySet<string> {
  const toolUseID = getToolUseID(message)
  if (!toolUseID) return EMPTY_STRING_SET
  return lookups.siblingToolUseIDs.get(toolUseID) ?? EMPTY_STRING_SET
}

export function getProgressMessagesFromLookup(
  message: NormalizedMessage,
  lookups: MessageLookups,
): ProgressMessage[] {
  const toolUseID = getToolUseID(message)
  if (!toolUseID) return []
  return lookups.progressMessagesByToolUseID.get(toolUseID) ?? []
}

export function hasUnresolvedHooksFromLookup(
  toolUseID: string,
  hookEvent: HookEvent,
  lookups: MessageLookups,
): boolean {
  const inProgressCount =
    lookups.inProgressHookCounts.get(toolUseID)?.get(hookEvent) ?? 0
  const resolvedCount =
    lookups.resolvedHookCounts.get(toolUseID)?.get(hookEvent) ?? 0
  return inProgressCount > resolvedCount
}

export function getToolUseIDs(
  normalizedMessages: NormalizedMessage[],
): Set<string> {
  return new Set(
    normalizedMessages
      .filter(
        message =>
          message.type === 'assistant' &&
          Array.isArray(message.message.content) &&
          message.message.content[0]?.type === 'tool_use',
      )
      .map(
        message =>
          (message as AssistantMessage).message.content[0].id as string,
      ),
  )
}
