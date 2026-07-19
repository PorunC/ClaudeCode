import type { ToolResultBlockParam } from '@anthropic-ai/sdk/resources/index.mjs'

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
export {
  shouldShowUserMessage,
  textForResubmit,
} from '../bootstrap/userMessagePresentation.js'
export { deriveShortMessageId } from '../domain/conversation/ids.js'
export { PLAN_PHASE4_CONTROL } from '../domain/conversation/modeReminders.js'
export { wrapCommandText } from '../domain/conversation/messageOriginText.js'
export {
  wrapInSystemReminder,
  wrapMessagesInSystemReminder,
} from '../domain/conversation/systemReminder.js'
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
export { mergeAssistantMessages } from '../infrastructure/messages/messageMerging.js'
export {
  mergeUserContentBlocks,
  mergeUserMessages,
  mergeUserMessagesAndToolResults,
} from '../bootstrap/messageMerging.js'
export {
  filterOrphanedThinkingOnlyMessages,
  filterWhitespaceOnlyAssistantMessages,
} from '../bootstrap/recoveryMessageFiltering.js'
export { createUserMessage } from '../infrastructure/messages/createUserMessage.js'
export {
  createModelSwitchBreadcrumbs,
  createSyntheticUserCaveatMessage,
  createUserInterruptionMessage,
  prepareUserContent,
} from '../infrastructure/messages/userInputMessages.js'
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
export { extractTag } from '../shared/text/extractTag.js'

export const createToolResultStopMessage: (
  toolUseID: string,
) => ToolResultBlockParam = createToolResultStopMessageCore

export {
  normalizeAttachmentForAPI,
  normalizeMessagesForAPI,
} from '../bootstrap/apiMessageNormalization.js'
