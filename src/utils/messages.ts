import type {
  ContentBlock,
  ContentBlockParam,
  RedactedThinkingBlock,
  RedactedThinkingBlockParam,
  ThinkingBlock,
  ThinkingBlockParam,
  ToolResultBlockParam,
  ToolUseBlock,
  ToolUseBlockParam,
} from '@anthropic-ai/sdk/resources/index.mjs'
import type { UUID } from 'crypto'
import {
  type AnalyticsMetadata_I_VERIFIED_THIS_IS_NOT_CODE_OR_FILEPATHS,
  logEvent,
} from 'src/services/analytics/index.js'
import {
  routeAttachmentForAPI,
  type AttachmentNormalizationHandlers,
  type ReminderAttachmentType,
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
import {
  CANCEL_MESSAGE,
  extractTextContent,
  getAssistantMessageText,
  getContentText,
  isEmptyMessageText,
  NO_CONTENT_MESSAGE,
  NO_RESPONSE_REQUESTED,
  REJECT_MESSAGE,
  stripPromptXMLTags,
} from '../domain/conversation/messageText.js'
import { SYNTHETIC_MODEL } from '../domain/model/identity.js'
export {
  CANCEL_MESSAGE,
  extractTextContent,
  getAssistantMessageText,
  getContentText,
  getUserMessageText,
  INTERRUPT_MESSAGE,
  INTERRUPT_MESSAGE_FOR_TOOL_USE,
  isEmptyMessageText,
  NO_RESPONSE_REQUESTED,
  REJECT_MESSAGE,
  stripPromptXMLTags,
  SYNTHETIC_MESSAGES,
} from '../domain/conversation/messageText.js'
export {
  AUTO_REJECT_MESSAGE,
  buildClassifierUnavailableMessage,
  DENIAL_WORKAROUND_GUIDANCE,
  DONT_ASK_REJECT_MESSAGE,
  isClassifierDenial,
  PLAN_REJECTION_PREFIX,
  REJECT_MESSAGE_WITH_REASON_PREFIX,
  SUBAGENT_REJECT_MESSAGE,
  SUBAGENT_REJECT_MESSAGE_WITH_REASON_PREFIX,
} from '../domain/permissions/rejectionMessages.js'
export { SYNTHETIC_MODEL } from '../domain/model/identity.js'
import { OUTPUT_STYLE_CONFIG } from '../constants/outputStyles.js'
import {
  getImageTooLargeErrorMessage,
  getPdfInvalidErrorMessage,
  getPdfPasswordProtectedErrorMessage,
  getPdfTooLargeErrorMessage,
  getRequestTooLargeErrorMessage,
} from '../services/api/errors.js'
import { messageNormalizationRuntime } from '../bootstrap/messageNormalizationRuntime.js'
import {
  getAutoModeInstructions,
  getPlanModeInstructions,
} from '../bootstrap/modeReminderMessages.js'
import { getAttachmentReminderMessages } from '../bootstrap/attachmentReminderMessages.js'
import { getQueuedCommandMessages } from '../bootstrap/queuedCommandMessages.js'
import { getMcpResourceMessages } from '../bootstrap/mcpResourceMessages.js'
import { getGatedAttachmentMessages } from '../bootstrap/gatedAttachmentMessages.js'
export {
  shouldShowUserMessage,
  textForResubmit,
} from '../bootstrap/userMessagePresentation.js'
import type {
  AssistantMessage,
  AttachmentMessage,
  Message,
  NormalizedAssistantMessage,
  NormalizedUserMessage,
  SystemLocalCommandMessage,
  SystemMessage,
  UserMessage,
} from '../types/message.js'
import {
  type Attachment,
  memoryHeader,
} from './attachments.js'
import { quote } from './bash/shellQuote.js'
import { jsonStringify } from './slowOperations.js'
import { isSystemLocalCommandMessage } from '../domain/conversation/messageRules.js'
export { deriveShortMessageId } from '../domain/conversation/ids.js'
export { PLAN_PHASE4_CONTROL } from '../domain/conversation/modeReminders.js'
export { wrapCommandText } from '../domain/conversation/messageOriginText.js'
import {
  ensureSystemReminderWrap,
  wrapMessagesInSystemReminder,
} from '../domain/conversation/systemReminder.js'
export {
  wrapInSystemReminder,
  wrapMessagesInSystemReminder,
} from '../domain/conversation/systemReminder.js'
import {
  selectNonOrphanedThinkingMessages,
  selectNonWhitespaceAssistantMessages,
} from '../domain/conversation/recoveryFilters.js'
import { createToolResultStopMessage as createToolResultStopMessageCore } from '../domain/conversation/toolResult.js'
export { filterUnresolvedToolUses } from '../domain/conversation/recoveryFilters.js'
export {
  isCompactBoundaryMessage,
  isNotEmptyMessage,
  isSyntheticMessage,
  isThinkingMessage,
  isSystemLocalCommandMessage,
  isToolUseRequestMessage,
  isToolUseResultMessage,
} from '../domain/conversation/messageRules.js'
export {
  findLastCompactBoundaryIndex,
} from '../domain/conversation/compactBoundary.js'
export {
  getMessagesAfterCompactBoundary,
} from '../bootstrap/compactBoundary.js'
export { normalizeContentFromAPI } from '../bootstrap/apiResponseContent.js'
export {
  handleMessageFromStream,
  type StreamingThinking,
  type StreamingToolUse,
} from '../bootstrap/streamMessageHandling.js'
export { ensureToolResultPairing } from '../bootstrap/toolResultPairing.js'
export { stripSignatureBlocks } from '../bootstrap/signatureBlocks.js'
export {
  buildYoloRejectionMessage,
} from '../bootstrap/permissionRejectionMessages.js'
export { SYNTHETIC_TOOL_RESULT_PLACEHOLDER } from '../domain/conversation/toolResultPairing.js'
export { withMemoryCorrectionHint } from '../infrastructure/messages/memoryCorrectionHint.js'
export { formatCommandInputTags } from '../domain/conversation/localCommand.js'

import type {
  BetaContentBlock,
  BetaRedactedThinkingBlock,
  BetaThinkingBlock,
} from '@anthropic-ai/sdk/resources/beta/messages/messages.mjs'
import { BashTool } from 'src/tools/BashTool/BashTool.js'
import { MAX_LINES_TO_READ } from 'src/tools/FileReadTool/prompt.js'
import type { DeepImmutable } from 'src/types/utils.js'
import { DiagnosticTrackingService } from '../services/diagnosticTracking.js'
import {
  type Tools,
  toolMatchesName,
} from '../Tool.js'
import {
  FileReadTool,
  type Output as FileReadToolOutput,
} from '../tools/FileReadTool/FileReadTool.js'
import { createUserMessage } from '../infrastructure/messages/createUserMessage.js'
import {
  createToolResultMessage,
  createToolUseMessage,
} from '../infrastructure/messages/attachmentToolProjection.js'
import {
  smooshSystemReminderSiblings,
} from '../infrastructure/messages/systemReminderSiblings.js'
import { mergeAssistantMessages } from '../infrastructure/messages/messageMerging.js'
export { mergeAssistantMessages } from '../infrastructure/messages/messageMerging.js'
import {
  mergeAdjacentUserMessages,
  mergeUserContentBlocks,
  mergeUserMessages,
  mergeUserMessagesAndToolResults,
} from '../bootstrap/messageMerging.js'
export {
  mergeUserContentBlocks,
  mergeUserMessages,
  mergeUserMessagesAndToolResults,
} from '../bootstrap/messageMerging.js'
export { createUserMessage } from '../infrastructure/messages/createUserMessage.js'
export {
  createModelSwitchBreadcrumbs,
  createSyntheticUserCaveatMessage,
  createUserInterruptionMessage,
  prepareUserContent,
} from '../infrastructure/messages/userInputMessages.js'
import {
  reorderAttachmentsForAPI,
  stripCallerFieldFromAssistantMessage,
  stripToolReferenceBlocksFromUserMessage,
} from '../infrastructure/messages/apiMessagePreparation.js'
import {
  appendMessageTagToUserMessage,
  contentHasToolReference,
  relocateToolReferenceSiblings,
  sanitizeErrorToolResultContent,
} from '../infrastructure/messages/apiMessageTransforms.js'
import { stripUnavailableToolReferencesFromUserMessage } from '../bootstrap/toolReferenceFiltering.js'
export {
  reorderAttachmentsForAPI,
  stripCallerFieldFromAssistantMessage,
  stripToolReferenceBlocksFromUserMessage,
} from '../infrastructure/messages/apiMessagePreparation.js'
export {
  createAssistantAPIErrorMessage,
  createAssistantMessage,
} from '../infrastructure/messages/createAssistantMessage.js'
export {
  createProgressMessage,
  createToolUseSummaryMessage,
} from '../infrastructure/messages/createProgressMessage.js'
export { stripAdvisorBlocks } from '../infrastructure/messages/advisorBlockFiltering.js'
export {
  buildMessageLookups,
  buildSubagentLookups,
  EMPTY_LOOKUPS,
  EMPTY_STRING_SET,
  getProgressMessagesFromLookup,
  getSiblingToolUseIDs,
  getSiblingToolUseIDsFromLookup,
  getToolResultIDs,
  getToolUseID,
  getToolUseIDs,
  hasUnresolvedHooks,
  hasUnresolvedHooksFromLookup,
  type MessageLookups,
} from '../presentation/messages/messageLookups.js'
export { reorderMessagesInUI } from '../presentation/messages/messageOrdering.js'
export {
  countToolCalls,
  getLastAssistantMessage,
  hasSuccessfulToolCall,
  hasToolCallsInLastAssistantTurn,
} from '../domain/conversation/messageHistory.js'
export {
  deriveUUID,
  normalizeMessages,
} from '../domain/conversation/messageNormalization.js'
export {
  createAgentsKilledMessage,
  createApiMetricsMessage,
  createAwaySummaryMessage,
  createBridgeStatusMessage,
  createCommandInputMessage,
  createCompactBoundaryMessage,
  createMemorySavedMessage,
  createMicrocompactBoundaryMessage,
  createPermissionRetryMessage,
  createScheduledTaskFireMessage,
  createStopHookSummaryMessage,
  createSystemAPIErrorMessage,
  createSystemMessage,
  createTurnDurationMessage,
} from '../infrastructure/messages/createSystemMessage.js'
import { normalizeToolInputForAPI } from '../infrastructure/tools/toolInputNormalization.js'
import { logAntError } from './debug.js'
export { extractTag } from '../shared/text/extractTag.js'

import { isToolSearchEnabledOptimistic } from './toolSearch.js'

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

export const createToolResultStopMessage: (
  toolUseID: string,
) => ToolResultBlockParam = createToolResultStopMessageCore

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

function isToolResultMessage(msg: Message): boolean {
  if (msg.type !== 'user') {
    return false
  }
  const content = msg.message.content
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

type ThinkingBlockType =
  | ThinkingBlock
  | RedactedThinkingBlock
  | ThinkingBlockParam
  | RedactedThinkingBlockParam
  | BetaThinkingBlock
  | BetaRedactedThinkingBlock

function isThinkingBlock(
  block: ContentBlockParam | ContentBlock | BetaContentBlock,
): block is ThinkingBlockType {
  return block.type === 'thinking' || block.type === 'redacted_thinking'
}

/**
 * Filter trailing thinking blocks from the last message if it's an assistant message.
 * The API doesn't allow assistant messages to end with thinking/redacted_thinking blocks.
 */
function filterTrailingThinkingFromLastAssistant(
  messages: (UserMessage | AssistantMessage)[],
): (UserMessage | AssistantMessage)[] {
  const lastMessage = messages.at(-1)
  if (!lastMessage || lastMessage.type !== 'assistant') {
    // Last message is not assistant, nothing to filter
    return messages
  }

  const content = lastMessage.message.content
  const lastBlock = content.at(-1)
  if (!lastBlock || !isThinkingBlock(lastBlock)) {
    return messages
  }

  // Find last non-thinking block
  let lastValidIndex = content.length - 1
  while (lastValidIndex >= 0) {
    const block = content[lastValidIndex]
    if (!block || !isThinkingBlock(block)) {
      break
    }
    lastValidIndex--
  }

  logEvent('tengu_filtered_trailing_thinking_block', {
    messageUUID:
      lastMessage.uuid as AnalyticsMetadata_I_VERIFIED_THIS_IS_NOT_CODE_OR_FILEPATHS,
    blocksRemoved: content.length - lastValidIndex - 1,
    remainingBlocks: lastValidIndex + 1,
  })

  // Insert placeholder if all blocks were thinking
  const filteredContent =
    lastValidIndex < 0
      ? [{ type: 'text' as const, text: '[No message content]', citations: [] }]
      : content.slice(0, lastValidIndex + 1)

  const result = [...messages]
  result[messages.length - 1] = {
    ...lastMessage,
    message: {
      ...lastMessage.message,
      content: filteredContent,
    },
  }
  return result
}

/**
 * Check if an assistant message has only whitespace-only text content blocks.
 * Returns true if all content blocks are text blocks with only whitespace.
 * Returns false if there are any non-text blocks (like tool_use) or text with actual content.
 */
/**
 * Filter out assistant messages with only whitespace-only text content.
 *
 * The API requires "text content blocks must contain non-whitespace text".
 * This can happen when the model outputs whitespace (like "\n\n") before a thinking block,
 * but the user cancels mid-stream, leaving only the whitespace text.
 *
 * This function removes such messages entirely rather than keeping a placeholder,
 * since whitespace-only content has no semantic value.
 *
 * Also used by conversationRecovery to filter these from the main state during session resume.
 */
export function filterWhitespaceOnlyAssistantMessages(
  messages: (UserMessage | AssistantMessage)[],
): (UserMessage | AssistantMessage)[]
export function filterWhitespaceOnlyAssistantMessages(
  messages: Message[],
): Message[]
export function filterWhitespaceOnlyAssistantMessages(
  messages: Message[],
): Message[] {
  const result = selectNonWhitespaceAssistantMessages(messages)
  for (const diagnostic of result.filtered) {
    logEvent('tengu_filtered_whitespace_only_assistant', {
      messageUUID:
        diagnostic.messageUUID as AnalyticsMetadata_I_VERIFIED_THIS_IS_NOT_CODE_OR_FILEPATHS,
    })
  }
  if (result.filtered.length === 0) return messages

  // Removing assistant messages may leave adjacent user messages that need
  // merging (the API requires alternating user/assistant roles).
  const merged: Message[] = []
  for (const message of result.messages) {
    const prev = merged.at(-1)
    if (message.type === 'user' && prev?.type === 'user') {
      merged[merged.length - 1] = mergeUserMessages(prev, message) // lvalue
    } else {
      merged.push(message)
    }
  }
  return merged
}

/**
 * Ensure all non-final assistant messages have non-empty content.
 *
 * The API requires "all messages must have non-empty content except for the
 * optional final assistant message". This can happen when the model returns
 * an empty content array.
 *
 * For non-final assistant messages with empty content, we insert a placeholder.
 * The final assistant message is left as-is since it's allowed to be empty (for prefill).
 *
 * Note: Whitespace-only text content is handled separately by filterWhitespaceOnlyAssistantMessages.
 */
function ensureNonEmptyAssistantContent(
  messages: (UserMessage | AssistantMessage)[],
): (UserMessage | AssistantMessage)[] {
  if (messages.length === 0) {
    return messages
  }

  let hasChanges = false
  const result = messages.map((message, index) => {
    // Skip non-assistant messages
    if (message.type !== 'assistant') {
      return message
    }

    // Skip the final message (allowed to be empty for prefill)
    if (index === messages.length - 1) {
      return message
    }

    // Check if content is empty
    const content = message.message.content
    if (Array.isArray(content) && content.length === 0) {
      hasChanges = true
      logEvent('tengu_fixed_empty_assistant_content', {
        messageUUID:
          message.uuid as AnalyticsMetadata_I_VERIFIED_THIS_IS_NOT_CODE_OR_FILEPATHS,
        messageIndex: index,
      })

      return {
        ...message,
        message: {
          ...message.message,
          content: [
            { type: 'text' as const, text: NO_CONTENT_MESSAGE, citations: [] },
          ],
        },
      }
    }

    return message
  })

  return hasChanges ? result : messages
}

/**
 * Filter orphaned thinking-only assistant messages.
 *
 * During streaming, each content block is yielded as a separate message with the same
 * message.id. When messages are loaded for resume, interleaved user messages or attachments
 * can prevent proper merging by message.id, leaving orphaned assistant messages that contain
 * only thinking blocks. These cause "thinking blocks cannot be modified" API errors.
 *
 * A thinking-only message is "orphaned" if there is NO other assistant message with the
 * same message.id that contains non-thinking content (text, tool_use, etc). If such a
 * message exists, the thinking block will be merged with it in normalizeMessagesForAPI().
 */
export function filterOrphanedThinkingOnlyMessages(
  messages: (UserMessage | AssistantMessage)[],
): (UserMessage | AssistantMessage)[]
export function filterOrphanedThinkingOnlyMessages(
  messages: Message[],
): Message[]
export function filterOrphanedThinkingOnlyMessages(
  messages: Message[],
): Message[] {
  const result = selectNonOrphanedThinkingMessages(messages)
  for (const diagnostic of result.filtered) {
    logEvent('tengu_filtered_orphaned_thinking_message', {
      messageUUID:
        diagnostic.messageUUID as AnalyticsMetadata_I_VERIFIED_THIS_IS_NOT_CODE_OR_FILEPATHS,
      messageId:
        diagnostic.messageId as AnalyticsMetadata_I_VERIFIED_THIS_IS_NOT_CODE_OR_FILEPATHS,
      blockCount: diagnostic.blockCount,
    })
  }
  return result.messages
}
