import {
  analyzeToolResultPairing,
  createSyntheticToolResultBlock,
  formatStrictToolResultPairingError,
  formatToolResultPairingRepairError,
} from '../../domain/conversation/toolResultPairing.js'
import { NO_CONTENT_MESSAGE } from '../../domain/conversation/messageText.js'
import type {
  AssistantMessage,
  UserMessage,
} from '../../types/message.js'

export type ToolResultPairingContentBlock = {
  type: string
  id?: string
  tool_use_id?: string
  text?: string
  content?: unknown
  is_error?: boolean
  citations?: unknown[]
}

export type ToolResultPairingRepairMetadata = {
  messageCount: number
  repairedMessageCount: number
  messageTypes: string
}

export type ToolResultPairingDependencies = {
  createUserMessage(input: {
    content: string | ToolResultPairingContentBlock[]
    isMeta: true
  }): UserMessage
  isStrictToolResultPairing(): boolean
  isSystemReminderSmooshingEnabled(): boolean
  smooshSystemReminderSiblings(
    messages: (UserMessage | AssistantMessage)[],
  ): (UserMessage | AssistantMessage)[]
  recordRepair(metadata: ToolResultPairingRepairMetadata): void
  reportRepair(error: Error): void
}

type PairingAssistantMessage = Omit<AssistantMessage, 'message'> & {
  message: {
    id?: string
    content: ToolResultPairingContentBlock[]
    [key: string]: unknown
  }
}

type PairingUserMessage = Omit<UserMessage, 'message'> & {
  message: {
    content: string | ToolResultPairingContentBlock[]
    [key: string]: unknown
  }
}

function describeMessageStructure(
  messages: (UserMessage | AssistantMessage)[],
): string[] {
  return messages.map((message, index) => {
    if (message.type === 'assistant') {
      const assistant = message as PairingAssistantMessage
      const toolUses = assistant.message.content
        .filter(block => block.type === 'tool_use')
        .map(block => block.id)
      const serverToolUses = assistant.message.content
        .filter(
          block =>
            block.type === 'server_tool_use' || block.type === 'mcp_tool_use',
        )
        .map(block => block.id)
      const parts = [
        `id=${assistant.message.id}`,
        `tool_uses=[${toolUses.join(',')}]`,
      ]
      if (serverToolUses.length > 0) {
        parts.push(`server_tool_uses=[${serverToolUses.join(',')}]`)
      }
      return `[${index}] assistant(${parts.join(', ')})`
    }

    const user = message as PairingUserMessage
    if (Array.isArray(user.message.content)) {
      const toolResults = user.message.content
        .filter(block => block.type === 'tool_result')
        .map(block => block.tool_use_id)
      if (toolResults.length > 0) {
        return `[${index}] user(tool_results=[${toolResults.join(',')}])`
      }
    }
    return `[${index}] ${message.type}`
  })
}

/** Repair API protocol pairing while delegating runtime policy and effects. */
export function ensureToolResultPairing(
  dependencies: ToolResultPairingDependencies,
  messages: (UserMessage | AssistantMessage)[],
): (UserMessage | AssistantMessage)[] {
  const result: (UserMessage | AssistantMessage)[] = []
  let repaired = false

  // Duplicate IDs can survive normalization when they occur in separate
  // assistant envelopes, so pairing must track the entire request.
  const allSeenToolUseIds = new Set<string>()

  for (let index = 0; index < messages.length; index++) {
    const message = messages[index]!

    if (message.type !== 'assistant') {
      const user = message as PairingUserMessage
      if (
        user.type === 'user' &&
        Array.isArray(user.message.content) &&
        result.at(-1)?.type !== 'assistant'
      ) {
        const stripped = user.message.content.filter(
          block => block.type !== 'tool_result',
        )
        if (stripped.length !== user.message.content.length) {
          repaired = true
          // Keep a user placeholder when a resumed payload would otherwise
          // begin with an assistant message and violate role alternation.
          const content =
            stripped.length > 0
              ? stripped
              : result.length === 0
                ? [
                    {
                      type: 'text',
                      text: '[Orphaned tool result removed due to conversation resume]',
                    },
                  ]
                : null
          if (content !== null) {
            result.push({
              ...user,
              message: { ...user.message, content },
            } as UserMessage)
          }
          continue
        }
      }
      result.push(message)
      continue
    }

    const assistant = message as PairingAssistantMessage
    const serverResultIds = new Set<string>()
    for (const block of assistant.message.content) {
      if (typeof block.tool_use_id === 'string') {
        serverResultIds.add(block.tool_use_id)
      }
    }

    const seenToolUseIds = new Set<string>()
    const finalContent = assistant.message.content.filter(block => {
      if (block.type === 'tool_use') {
        const id = block.id as string
        if (allSeenToolUseIds.has(id)) {
          repaired = true
          return false
        }
        allSeenToolUseIds.add(id)
        seenToolUseIds.add(id)
      }
      if (
        (block.type === 'server_tool_use' || block.type === 'mcp_tool_use') &&
        !serverResultIds.has(block.id as string)
      ) {
        // Server-side uses require their result in the same assistant message.
        repaired = true
        return false
      }
      return true
    })

    const assistantContentChanged =
      finalContent.length !== assistant.message.content.length
    if (finalContent.length === 0) {
      finalContent.push({
        type: 'text',
        text: '[Tool use interrupted]',
        citations: [],
      })
    }

    result.push(
      assistantContentChanged
        ? ({
            ...assistant,
            message: { ...assistant.message, content: finalContent },
          } as AssistantMessage)
        : message,
    )

    const nextMessage = messages[index + 1]
    const toolResultIds: string[] = []
    if (nextMessage?.type === 'user') {
      const nextUser = nextMessage as PairingUserMessage
      if (Array.isArray(nextUser.message.content)) {
        for (const block of nextUser.message.content) {
          if (block.type === 'tool_result') {
            toolResultIds.push(block.tool_use_id as string)
          }
        }
      }
    }

    const {
      missingIds,
      orphanedIds,
      hasDuplicateToolResults,
    } = analyzeToolResultPairing([...seenToolUseIds], toolResultIds)
    if (
      missingIds.length === 0 &&
      orphanedIds.length === 0 &&
      !hasDuplicateToolResults
    ) {
      continue
    }

    repaired = true
    const syntheticBlocks = missingIds.map(createSyntheticToolResultBlock)

    if (nextMessage?.type === 'user') {
      const nextUser = nextMessage as PairingUserMessage
      let content: ToolResultPairingContentBlock[] = Array.isArray(
        nextUser.message.content,
      )
        ? nextUser.message.content
        : [{ type: 'text', text: nextUser.message.content }]

      if (orphanedIds.length > 0 || hasDuplicateToolResults) {
        const orphanedSet = new Set(orphanedIds)
        const seenToolResultIds = new Set<string>()
        content = content.filter(block => {
          if (block.type === 'tool_result') {
            const id = block.tool_use_id as string
            if (orphanedSet.has(id)) return false
            if (seenToolResultIds.has(id)) return false
            seenToolResultIds.add(id)
          }
          return true
        })
      }

      const patchedContent: ToolResultPairingContentBlock[] = [
        ...syntheticBlocks,
        ...content,
      ]
      index++
      if (patchedContent.length > 0) {
        const patchedNext = {
          ...nextUser,
          message: { ...nextUser.message, content: patchedContent },
        } as UserMessage
        result.push(
          dependencies.isSystemReminderSmooshingEnabled()
            ? dependencies.smooshSystemReminderSiblings([patchedNext])[0]!
            : patchedNext,
        )
      } else {
        result.push(
          dependencies.createUserMessage({
            content: NO_CONTENT_MESSAGE,
            isMeta: true,
          }),
        )
      }
    } else if (syntheticBlocks.length > 0) {
      result.push(
        dependencies.createUserMessage({
          content: syntheticBlocks,
          isMeta: true,
        }),
      )
    }
  }

  if (repaired) {
    const messageTypes = describeMessageStructure(messages)
    if (dependencies.isStrictToolResultPairing()) {
      throw new Error(formatStrictToolResultPairingError(messageTypes))
    }

    dependencies.recordRepair({
      messageCount: messages.length,
      repairedMessageCount: result.length,
      messageTypes: messageTypes.join('; '),
    })
    dependencies.reportRepair(
      new Error(
        formatToolResultPairingRepairError(
          messages.length,
          result.length,
          messageTypes,
        ),
      ),
    )
  }

  return result
}
