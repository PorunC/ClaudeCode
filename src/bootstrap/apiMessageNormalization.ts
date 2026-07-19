import {
  routeAttachmentForAPI,
  type AttachmentNormalizationHandlers,
} from '../application/conversation/attachmentNormalization.js'
import {
  runApiMessageNormalization,
  type ApiMessageNormalizationPipeline,
} from '../application/conversation/apiMessageNormalization.js'
import {
  runApiMessageProjection,
  type ApiMessageProjectionHandlers,
} from '../application/conversation/apiMessageProjection.js'
import { companionIntroText } from '../buddy/prompt.js'
import { OUTPUT_STYLE_CONFIG } from '../constants/outputStyles.js'
import { SYNTHETIC_MODEL } from '../domain/model/identity.js'
import { isSystemLocalCommandMessage } from '../domain/conversation/messageRules.js'
import {
  ensureSystemReminderWrap,
  wrapMessagesInSystemReminder,
} from '../domain/conversation/systemReminder.js'
import {
  createToolResultMessage,
  createToolUseMessage,
} from '../infrastructure/messages/attachmentToolProjection.js'
import {
  reorderAttachmentsForAPI,
  stripToolReferenceBlocksFromUserMessage,
} from '../infrastructure/messages/apiMessagePreparation.js'
import {
  appendMessageTagToUserMessage,
  contentHasToolReference,
  relocateToolReferenceSiblings,
  sanitizeErrorToolResultContent,
} from '../infrastructure/messages/apiMessageTransforms.js'
import { createUserMessage } from '../infrastructure/messages/createUserMessage.js'
import { mergeAssistantMessages } from '../infrastructure/messages/messageMerging.js'
import { smooshSystemReminderSiblings } from '../infrastructure/messages/systemReminderSiblings.js'
import { normalizeToolInputForAPI } from '../infrastructure/tools/toolInputNormalization.js'
import {
  getImageTooLargeErrorMessage,
  getPdfInvalidErrorMessage,
  getPdfPasswordProtectedErrorMessage,
  getPdfTooLargeErrorMessage,
  getRequestTooLargeErrorMessage,
} from '../services/api/errors.js'
import { DiagnosticTrackingService } from '../services/diagnosticTracking.js'
import {
  type Tools,
  toolMatchesName,
} from '../Tool.js'
import { BashTool } from '../tools/BashTool/BashTool.js'
import {
  FileReadTool,
  type Output as FileReadToolOutput,
} from '../tools/FileReadTool/FileReadTool.js'
import { MAX_LINES_TO_READ } from '../tools/FileReadTool/prompt.js'
import type {
  AssistantMessage,
  AttachmentMessage,
  Message,
  SystemLocalCommandMessage,
  UserMessage,
} from '../types/message.js'
import {
  type Attachment,
  memoryHeader,
} from '../utils/attachments.js'
import { quote } from '../utils/bash/shellQuote.js'
import { logAntError } from '../utils/debug.js'
import { jsonStringify } from '../utils/slowOperations.js'
import { isToolSearchEnabledOptimistic } from '../utils/toolSearch.js'
import { getAttachmentReminderMessages } from './attachmentReminderMessages.js'
import { getGatedAttachmentMessages } from './gatedAttachmentMessages.js'
import { getMcpResourceMessages } from './mcpResourceMessages.js'
import { messageNormalizationRuntime } from './messageNormalizationRuntime.js'
import {
  mergeAdjacentUserMessages,
  mergeUserMessages,
  mergeUserMessagesAndToolResults,
} from './messageMerging.js'
import {
  getAutoModeInstructions,
  getPlanModeInstructions,
} from './modeReminderMessages.js'
import { getQueuedCommandMessages } from './queuedCommandMessages.js'
import {
  ensureNonEmptyAssistantContent,
  filterOrphanedThinkingOnlyMessages,
  filterTrailingThinkingFromLastAssistant,
  filterWhitespaceOnlyAssistantMessages,
} from './recoveryMessageFiltering.js'
import { stripUnavailableToolReferencesFromUserMessage } from './toolReferenceFiltering.js'

const TOOL_REFERENCE_TURN_BOUNDARY = 'Tool loaded.'

function isSyntheticApiErrorMessage(
  message: Message,
): message is AssistantMessage & { isApiErrorMessage: true } {
  return (
    message.type === 'assistant' &&
    message.isApiErrorMessage === true &&
    message.message.model === SYNTHETIC_MODEL
  )
}

function projectMessagesForAPI(
  messages: Message[],
  tools: Tools,
): (UserMessage | AssistantMessage)[] {
  return runApiMessageProjection(messages, tools, apiMessageProjectionHandlers)
}

type PreparedApiMessage =
  | UserMessage
  | AssistantMessage
  | AttachmentMessage
  | SystemLocalCommandMessage

type ApiMessageProjectionContext = Readonly<{
  availableToolNames: ReadonlySet<string>
  stripTargets: ReadonlyMap<string, ReadonlySet<string>>
}>

function prepareMessagesForAPIProjection(
  messages: Message[],
  tools: Tools,
): {
  messages: PreparedApiMessage[]
  context: ApiMessageProjectionContext
} {
  const availableToolNames = new Set(tools.map(t => t.name))

  // Attachments move to their API boundary; display-only virtual turns vanish.
  const reorderedMessages = reorderAttachmentsForAPI(messages).filter(
    message =>
      !(
        (message.type === 'user' || message.type === 'assistant') &&
        message.isVirtual
      ),
  )

  const errorToBlockTypes: Record<string, Set<string>> = {
    [getPdfTooLargeErrorMessage()]: new Set(['document']),
    [getPdfPasswordProtectedErrorMessage()]: new Set(['document']),
    [getPdfInvalidErrorMessage()]: new Set(['document']),
    [getImageTooLargeErrorMessage()]: new Set(['image']),
    [getRequestTooLargeErrorMessage()]: new Set(['document', 'image']),
  }

  const stripTargets = new Map<string, Set<string>>()
  // Size errors remove only the offending blocks from the nearest meta input.
  for (let i = 0; i < reorderedMessages.length; i++) {
    const message = reorderedMessages[i]!
    if (!isSyntheticApiErrorMessage(message)) continue

    const errorText =
      Array.isArray(message.message.content) &&
      message.message.content[0]?.type === 'text'
        ? message.message.content[0].text
        : undefined
    if (!errorText) continue

    const blockTypesToStrip = errorToBlockTypes[errorText]
    if (!blockTypesToStrip) continue

    for (let j = i - 1; j >= 0; j--) {
      const candidate = reorderedMessages[j]!
      if (candidate.type === 'user' && candidate.isMeta) {
        const existing = stripTargets.get(candidate.uuid)
        if (existing) {
          for (const type of blockTypesToStrip) existing.add(type)
        } else {
          stripTargets.set(candidate.uuid, new Set(blockTypesToStrip))
        }
        break
      }
      if (isSyntheticApiErrorMessage(candidate)) continue
      break
    }
  }

  const preparedMessages = reorderedMessages.filter(
    (message): message is PreparedApiMessage =>
      message.type !== 'progress' &&
      !(message.type === 'system' && !isSystemLocalCommandMessage(message)) &&
      !isSyntheticApiErrorMessage(message),
  )

  return {
    messages: preparedMessages,
    context: { availableToolNames, stripTargets },
  }
}

function projectSystemMessageForAPI(
  message: SystemLocalCommandMessage,
): UserMessage {
  // Local command output remains available to later model turns.
  return createUserMessage({
    content: message.content,
    uuid: message.uuid,
    timestamp: message.timestamp,
  })
}

function projectUserMessageForAPI(
  message: UserMessage,
  context: ApiMessageProjectionContext,
): UserMessage | null {
  // Tool-search builds retain valid references; standard builds remove all.
  let projected = isToolSearchEnabledOptimistic()
    ? stripUnavailableToolReferencesFromUserMessage(
        message,
        context.availableToolNames,
      )
    : stripToolReferenceBlocksFromUserMessage(message)

  const typesToStrip = context.stripTargets.get(projected.uuid)
  if (typesToStrip && projected.isMeta) {
    const content = projected.message.content
    if (Array.isArray(content)) {
      const filtered = content.filter(block => !typesToStrip.has(block.type))
      if (filtered.length === 0) return null
      if (filtered.length < content.length) {
        projected = {
          ...projected,
          message: { ...projected.message, content: filtered },
        }
      }
    }
  }

  // The fallback sibling is skipped when deferred relocation owns this repair.
  if (!messageNormalizationRuntime.isToolReferenceDeferralEnabled()) {
    const content = projected.message.content
    if (
      Array.isArray(content) &&
      !content.some(
        block =>
          block.type === 'text' &&
          block.text.startsWith(TOOL_REFERENCE_TURN_BOUNDARY),
      ) &&
      contentHasToolReference(content)
    ) {
      projected = {
        ...projected,
        message: {
          ...projected.message,
          content: [
            ...content,
            { type: 'text', text: TOOL_REFERENCE_TURN_BOUNDARY },
          ],
        },
      }
    }
  }

  return projected
}

function projectAssistantMessageForAPI(
  message: AssistantMessage,
  tools: Tools,
): AssistantMessage {
  // Standard requests must not retain tool-search-only caller metadata.
  const toolSearchEnabled = isToolSearchEnabledOptimistic()
  return {
    ...message,
    message: {
      ...message.message,
      content: message.message.content.map(block => {
        if (block.type !== 'tool_use') return block

        const tool = tools.find(candidate =>
          toolMatchesName(candidate, block.name),
        )
        const input = tool
          ? normalizeToolInputForAPI(
              tool,
              block.input as Record<string, unknown>,
            )
          : block.input
        const name = tool?.name ?? block.name

        return toolSearchEnabled
          ? { ...block, name, input }
          : {
              type: 'tool_use' as const,
              id: block.id,
              name,
              input,
            }
      }),
    },
  }
}

function projectAttachmentMessageForAPI(
  message: AttachmentMessage,
): UserMessage[] {
  const projected = routeAttachmentForAPI(
    message.attachment,
    attachmentNormalizationHandlers,
  )
  return messageNormalizationRuntime.isSystemReminderSmooshingEnabled()
    ? projected.map(ensureSystemReminderWrap)
    : projected
}

const apiMessageProjectionHandlers = {
  prepareMessages: prepareMessagesForAPIProjection,
  projectSystemMessage: projectSystemMessageForAPI,
  projectUserMessage: projectUserMessageForAPI,
  projectAssistantMessage: (
    message: AssistantMessage,
    _context: ApiMessageProjectionContext,
    tools: Tools,
  ) => projectAssistantMessageForAPI(message, tools),
  projectAttachmentMessage: projectAttachmentMessageForAPI,
  mergeUserMessages,
  mergeUserMessagesAndToolResults,
  isToolResultMessage,
  getAssistantMessageId: (message: AssistantMessage) => message.message.id,
  mergeAssistantMessages,
} satisfies ApiMessageProjectionHandlers<
  Message,
  Tools,
  PreparedApiMessage,
  ApiMessageProjectionContext,
  UserMessage | AssistantMessage
>

const apiMessageNormalizationPipeline = {
  projectMessages: projectMessagesForAPI,
  isToolReferenceDeferralEnabled: () =>
    messageNormalizationRuntime.isToolReferenceDeferralEnabled(),
  relocateToolReferenceSiblings,
  filterOrphanedThinking: filterOrphanedThinkingOnlyMessages,
  filterTrailingThinking: filterTrailingThinkingFromLastAssistant,
  filterWhitespaceOnly: filterWhitespaceOnlyAssistantMessages,
  ensureNonEmptyAssistantContent,
  isSystemReminderSmooshingEnabled: () =>
    messageNormalizationRuntime.isSystemReminderSmooshingEnabled(),
  mergeAdjacentUserMessages,
  smooshSystemReminderSiblings,
  sanitizeErrorToolResultContent,
  shouldAppendMessageIds: () =>
    messageNormalizationRuntime.shouldAppendMessageIds(),
  appendMessageId: message =>
    appendMessageTagToUserMessage(message as UserMessage),
  validateImages: messages =>
    messageNormalizationRuntime.validateImages(messages),
} satisfies ApiMessageNormalizationPipeline<
  Message,
  Tools,
  UserMessage | AssistantMessage
>

export function normalizeMessagesForAPI(
  messages: Message[],
  tools: Tools = [],
): (UserMessage | AssistantMessage)[] {
  return runApiMessageNormalization(
    messages,
    tools,
    apiMessageNormalizationPipeline,
  )
}

function isToolResultMessage(message: Message): boolean {
  if (message.type !== 'user') return false

  const content = message.message.content
  if (typeof content === 'string') return false
  return content.some(block => block.type === 'tool_result')
}

type AttachmentByType<Type extends Attachment['type']> = Extract<
  Attachment,
  { type: Type }
>

function projectDirectoryAttachment(
  attachment: AttachmentByType<'directory'>,
): UserMessage[] {
  return wrapMessagesInSystemReminder([
    createToolUseMessage(
      BashTool.name,
      {
        command: `ls ${quote([attachment.path])}`,
        description: `Lists files in ${attachment.path}`,
      },
      jsonStringify,
    ),
    createToolResultMessage(
      BashTool,
      {
        stdout: attachment.content,
        stderr: '',
        interrupted: false,
      },
      jsonStringify,
    ),
  ])
}

function projectFileAttachment(
  attachment: AttachmentByType<'file'>,
): UserMessage[] | null {
  const fileContent = attachment.content as FileReadToolOutput
  switch (fileContent.type) {
    case 'image':
    case 'notebook':
    case 'pdf':
      return wrapMessagesInSystemReminder([
        createToolUseMessage(
          FileReadTool.name,
          { file_path: attachment.filename },
          jsonStringify,
        ),
        createToolResultMessage(FileReadTool, fileContent, jsonStringify),
      ])
    case 'text':
      return wrapMessagesInSystemReminder([
        createToolUseMessage(
          FileReadTool.name,
          { file_path: attachment.filename },
          jsonStringify,
        ),
        createToolResultMessage(FileReadTool, fileContent, jsonStringify),
        ...(attachment.truncated
          ? [
              createUserMessage({
                content: `Note: The file ${attachment.filename} was too large and has been truncated to the first ${MAX_LINES_TO_READ} lines. Don't tell the user about this truncation. Use ${FileReadTool.name} to read more of the file if you need.`,
                isMeta: true,
              }),
            ]
          : []),
      ])
    default:
      return null
  }
}

function projectRelevantMemoriesAttachment(
  attachment: AttachmentByType<'relevant_memories'>,
): UserMessage[] {
  return wrapMessagesInSystemReminder(
    attachment.memories.map(memory => {
      const header =
        memory.header ?? memoryHeader(memory.path, memory.mtimeMs)
      return createUserMessage({
        content: `${header}\n\n${memory.content}`,
        isMeta: true,
      })
    }),
  )
}

function projectOutputStyleAttachment(
  attachment: AttachmentByType<'output_style'>,
): UserMessage[] {
  const outputStyle =
    OUTPUT_STYLE_CONFIG[
      attachment.style as keyof typeof OUTPUT_STYLE_CONFIG
    ]
  if (!outputStyle) return []

  return wrapMessagesInSystemReminder([
    createUserMessage({
      content: `${outputStyle.name} output style is active. Remember to follow the specific guidelines for this style.`,
      isMeta: true,
    }),
  ])
}

function projectDiagnosticsAttachment(
  attachment: AttachmentByType<'diagnostics'>,
): UserMessage[] {
  if (attachment.files.length === 0) return []

  const summary = DiagnosticTrackingService.formatDiagnosticsSummary(
    attachment.files,
  )
  return wrapMessagesInSystemReminder([
    createUserMessage({
      content: `<new-diagnostics>The following new diagnostic issues were detected:\n\n${summary}</new-diagnostics>`,
      isMeta: true,
    }),
  ])
}

function projectAsyncHookResponseAttachment(
  attachment: AttachmentByType<'async_hook_response'>,
): UserMessage[] {
  const response = attachment.response
  const messages: UserMessage[] = []

  if (response.systemMessage) {
    messages.push(
      createUserMessage({ content: response.systemMessage, isMeta: true }),
    )
  }
  if (
    response.hookSpecificOutput &&
    'additionalContext' in response.hookSpecificOutput &&
    response.hookSpecificOutput.additionalContext
  ) {
    messages.push(
      createUserMessage({
        content: response.hookSpecificOutput.additionalContext,
        isMeta: true,
      }),
    )
  }

  return wrapMessagesInSystemReminder(messages)
}

function projectCompanionIntroAttachment(
  attachment: AttachmentByType<'companion_intro'>,
): UserMessage[] {
  return wrapMessagesInSystemReminder([
    createUserMessage({
      content: companionIntroText(attachment.name, attachment.species),
      isMeta: true,
    }),
  ])
}

const attachmentNormalizationHandlers = {
  getGatedMessages: getGatedAttachmentMessages,
  projectDirectory: projectDirectoryAttachment,
  projectFile: projectFileAttachment,
  projectReminder: getAttachmentReminderMessages,
  projectRelevantMemories: projectRelevantMemoriesAttachment,
  projectQueuedCommand: getQueuedCommandMessages,
  projectOutputStyle: projectOutputStyleAttachment,
  projectDiagnostics: projectDiagnosticsAttachment,
  projectPlanMode: getPlanModeInstructions,
  projectAutoMode: getAutoModeInstructions,
  projectMcpResource: getMcpResourceMessages,
  projectAsyncHookResponse: projectAsyncHookResponseAttachment,
  projectCompanionIntro: projectCompanionIntroAttachment,
  reportUnknownAttachment(type: string) {
    logAntError(
      'normalizeAttachmentForAPI',
      new Error(`Unknown attachment type: ${type}`),
    )
  },
} satisfies AttachmentNormalizationHandlers<Attachment, UserMessage>

export function normalizeAttachmentForAPI(
  attachment: Attachment,
): UserMessage[] {
  return routeAttachmentForAPI(attachment, attachmentNormalizationHandlers)
}
