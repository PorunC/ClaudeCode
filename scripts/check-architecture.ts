import { readFileSync, statSync } from 'fs'
import { dirname, join, normalize } from 'path'

type ImportKind = 'import-statement' | 'require-call' | 'dynamic-import'

type Baseline = {
  sourceFiles: number
  staticEdges: number
  allEdges: number
  staticCycleComponents: number
  staticCyclicNodes: number
  staticLargestCycle: number
  allCycleComponents: number
  allCyclicNodes: number
  allLargestCycle: number
  knownUnresolvedLocalImports: string[]
}

type GraphStats = {
  sourceFiles: number
  staticEdges: number
  allEdges: number
  staticCycleComponents: number
  staticCyclicNodes: number
  staticLargestCycle: number
  allCycleComponents: number
  allCyclicNodes: number
  allLargestCycle: number
  nonSourceLocalImports: number
  unresolvedLocalImports: number
}

export type LocalImportResolution =
  | { kind: 'external' }
  | { kind: 'source'; target: string }
  | { kind: 'non-source'; target: string }
  | { kind: 'unresolved' }

const ROOT = process.cwd()
const BASELINE_PATH = join(ROOT, 'scripts', 'architecture-baseline.json')
const SOURCE_GLOB = 'src/**/*.{ts,tsx,js,jsx}'
const APP_STATE_FACADE = 'src/state/AppState.tsx'
const APP_STATE_STORE_FACADE = 'src/state/AppStateStore.ts'
const MESSAGE_FACADE = 'src/utils/messages.ts'
const ADVISOR_FACADE = 'src/utils/advisor.ts'
const IMAGE_VALIDATION_FACADE = 'src/utils/imageValidation.ts'
const MESSAGE_PREDICATES_FACADE = 'src/utils/messagePredicates.ts'
const ATTACHMENTS_FACADE = 'src/utils/attachments.ts'
const HOOKS_FACADE = 'src/utils/hooks.ts'
const AGENT_HOOK_FACADE = 'src/utils/hooks/execAgentHook.ts'
const TOOL_SEARCH_PROMPT_FACADE = 'src/tools/ToolSearchTool/prompt.ts'
const SKILL_PROMPT_FACADE = 'src/tools/SkillTool/prompt.ts'
const TOKEN_ESTIMATION_FACADE = 'src/services/tokenEstimation.ts'
const CONVERSATION_TOKENS_FACADE = 'src/utils/tokens.ts'
const CLAUDE_AI_LIMITS_FACADE = 'src/services/claudeAiLimits.ts'
const CLAUDE_AI_LIMITS_HOOK_FACADE = 'src/services/claudeAiLimitsHook.ts'
const CLAUDE_API_FACADE = 'src/services/api/claude.ts'
const API_UTIL_FACADE = 'src/utils/api.ts'
const BASH_COMMANDS_FACADE = 'src/utils/bash/commands.ts'
const SHELL_PREFIX_FACADE = 'src/utils/shell/prefix.ts'
const SPAWN_MULTI_AGENT_FACADE = 'src/tools/shared/spawnMultiAgent.ts'
const TEAMMATE_LAYOUT_FACADE = 'src/utils/swarm/teammateLayoutManager.ts'
const STOP_TASK_FACADE = 'src/tasks/stopTask.ts'
const LOCAL_MAIN_SESSION_TASK_FACADE =
  'src/tasks/LocalMainSessionTask.ts'
const SHELL_FACADE = 'src/utils/Shell.ts'
const RENAME_COMMAND_FACADE = 'src/commands/rename/rename.ts'
const TOOL_SEARCH_UTIL_FACADE = 'src/utils/toolSearch.ts'
const VCR_FACADE = 'src/services/vcr.ts'
const ANALYZE_CONTEXT_FACADE = 'src/utils/analyzeContext.ts'
const DIAGNOSTIC_TRACKING_FACADE = 'src/services/diagnosticTracking.ts'
const AWAY_SUMMARY_FACADE = 'src/services/awaySummary.ts'
const AWAY_SUMMARY_HOOK_FACADE = 'src/hooks/useAwaySummary.ts'
const RATE_LIMIT_MESSAGES_FACADE = 'src/services/rateLimitMessages.ts'
const NOTIFIER_FACADE = 'src/services/notifier.ts'
const PREVENT_SLEEP_FACADE = 'src/services/preventSleep.ts'
const INTERNAL_LOGGING_FACADE = 'src/services/internalLogging.ts'
const FIRST_TOKEN_DATE_FACADE = 'src/services/api/firstTokenDate.ts'
const DUMP_PROMPTS_FACADE = 'src/services/api/dumpPrompts.ts'
const PROMPT_CACHE_BREAK_FACADE =
  'src/services/api/promptCacheBreakDetection.ts'
const API_LOGGING_FACADE = 'src/services/api/logging.ts'
const API_RETRY_FACADE = 'src/services/api/withRetry.ts'
const SESSION_INGRESS_FACADE = 'src/services/api/sessionIngress.ts'
const PLUGIN_CACHE_FACADE = 'src/utils/plugins/cacheUtils.ts'
const CONVERSATION_CONTEXT_FACADE = 'src/context.ts'
const SESSION_LIFECYCLE_HOOKS_FACADE = 'src/utils/sessionStart.ts'
const PERMISSION_SETUP_FACADE =
  'src/utils/permissions/permissionSetup.ts'
const PERMISSIONS_FACADE = 'src/utils/permissions/permissions.ts'
const MCP_CONFIG_FACADE = 'src/services/mcp/config.ts'
const IDE_FACADE = 'src/utils/ide.ts'
const DANGEROUS_PATTERNS_FACADE =
  'src/utils/permissions/dangerousPatterns.ts'
const SESSION_NAME_GENERATOR_FACADE =
  'src/commands/rename/generateSessionName.ts'
const SESSION_TITLE_FACADE = 'src/utils/sessionTitle.ts'
const EXIT_PLAN_PERMISSION_FACADE =
  'src/components/permissions/ExitPlanModePermissionRequest/ExitPlanModePermissionRequest.tsx'
const TOOL_REGISTRY_FACADE = 'src/tools.ts'
const SEND_MESSAGE_TOOL_FACADE =
  'src/tools/SendMessageTool/SendMessageTool.ts'
const RESUME_AGENT_FACADE = 'src/tools/AgentTool/resumeAgent.ts'
const COMMANDS_FACADE = 'src/commands.ts'
const QUERY_RUNTIME_FACADE = 'src/queryRuntime.ts'
const COMPACT_FACADE = 'src/services/compact/compact.ts'
const PROCESS_SLASH_COMMAND_FACADE =
  'src/utils/processUserInput/processSlashCommand.tsx'
const CONTEXT_COMMANDS_FACADE = 'src/commands/context/index.ts'
const CONTEXT_INTERACTIVE_FACADE = 'src/commands/context/context.tsx'
const CONTEXT_NON_INTERACTIVE_FACADE =
  'src/commands/context/context-noninteractive.ts'

export function isMcpConfigFacadeImportAllowed(importer: string): boolean {
  return importer.endsWith('.test.ts') || importer.endsWith('.test.tsx')
}

export function isIdeFacadeImportAllowed(importer: string): boolean {
  return importer.endsWith('.test.ts') || importer.endsWith('.test.tsx')
}

const APP_STATE_FACADE_EXPORT_OWNERS = new Map([
  ['AppStoreContext', 'appStateHooks.ts'],
  ['useAppState', 'appStateHooks.ts'],
  ['useAppStateMaybeOutsideOfProvider', 'appStateHooks.ts'],
  ['useAppStateStore', 'appStateHooks.ts'],
  ['useSetAppState', 'appStateHooks.ts'],
  ['AppState', 'AppStateStore.ts'],
  ['AppStateStore', 'AppStateStore.ts'],
  ['CompletionBoundary', 'application/promptSuggestion/state.ts'],
  ['getDefaultAppState', 'AppStateStore.ts'],
  ['IDLE_SPECULATION_STATE', 'application/promptSuggestion/state.ts'],
  ['SpeculationResult', 'application/promptSuggestion/state.ts'],
  ['SpeculationState', 'application/promptSuggestion/state.ts'],
])
const APP_STATE_STORE_FACADE_EXPORT_OWNERS = new Map([
  ['CompletionBoundary', 'application/promptSuggestion/state.ts'],
  ['IDLE_SPECULATION_STATE', 'application/promptSuggestion/state.ts'],
  ['SpeculationResult', 'application/promptSuggestion/state.ts'],
  ['SpeculationState', 'application/promptSuggestion/state.ts'],
])
const MESSAGE_FACADE_EXPORT_OWNERS = new Map([
  ['AUTO_REJECT_MESSAGE', 'domain/permissions/rejectionMessages.ts'],
  [
    'buildClassifierUnavailableMessage',
    'domain/permissions/rejectionMessages.ts',
  ],
  ['buildMessageLookups', 'presentation/messages/messageLookups.ts'],
  ['buildSubagentLookups', 'presentation/messages/messageLookups.ts'],
  [
    'buildYoloRejectionMessage',
    'bootstrap/permissionRejectionMessages.ts',
  ],
  ['CANCEL_MESSAGE', 'domain/conversation/messageText.ts'],
  ['countToolCalls', 'domain/conversation/messageHistory.ts'],
  [
    'createAgentsKilledMessage',
    'infrastructure/messages/createSystemMessage.ts',
  ],
  [
    'createAssistantAPIErrorMessage',
    'infrastructure/messages/createAssistantMessage.ts',
  ],
  [
    'createAssistantMessage',
    'infrastructure/messages/createAssistantMessage.ts',
  ],
  [
    'createApiMetricsMessage',
    'infrastructure/messages/createSystemMessage.ts',
  ],
  [
    'createAwaySummaryMessage',
    'infrastructure/messages/createSystemMessage.ts',
  ],
  [
    'createBridgeStatusMessage',
    'infrastructure/messages/createSystemMessage.ts',
  ],
  [
    'createCommandInputMessage',
    'infrastructure/messages/createSystemMessage.ts',
  ],
  [
    'createCompactBoundaryMessage',
    'infrastructure/messages/createSystemMessage.ts',
  ],
  [
    'createMemorySavedMessage',
    'infrastructure/messages/createSystemMessage.ts',
  ],
  [
    'createMicrocompactBoundaryMessage',
    'infrastructure/messages/createSystemMessage.ts',
  ],
  [
    'createModelSwitchBreadcrumbs',
    'infrastructure/messages/userInputMessages.ts',
  ],
  [
    'createPermissionRetryMessage',
    'infrastructure/messages/createSystemMessage.ts',
  ],
  [
    'createProgressMessage',
    'infrastructure/messages/createProgressMessage.ts',
  ],
  [
    'createScheduledTaskFireMessage',
    'infrastructure/messages/createSystemMessage.ts',
  ],
  [
    'createStopHookSummaryMessage',
    'infrastructure/messages/createSystemMessage.ts',
  ],
  [
    'createSystemAPIErrorMessage',
    'infrastructure/messages/createSystemMessage.ts',
  ],
  [
    'createSystemMessage',
    'infrastructure/messages/createSystemMessage.ts',
  ],
  [
    'createToolResultStopMessage',
    'domain/conversation/toolResult.ts',
  ],
  [
    'createSyntheticUserCaveatMessage',
    'infrastructure/messages/userInputMessages.ts',
  ],
  [
    'createToolUseSummaryMessage',
    'infrastructure/messages/createProgressMessage.ts',
  ],
  [
    'createTurnDurationMessage',
    'infrastructure/messages/createSystemMessage.ts',
  ],
  ['createUserMessage', 'infrastructure/messages/createUserMessage.ts'],
  [
    'createUserInterruptionMessage',
    'infrastructure/messages/userInputMessages.ts',
  ],
  ['DENIAL_WORKAROUND_GUIDANCE', 'domain/permissions/rejectionMessages.ts'],
  ['deriveShortMessageId', 'domain/conversation/ids.ts'],
  ['deriveUUID', 'domain/conversation/messageNormalization.ts'],
  ['DONT_ASK_REJECT_MESSAGE', 'domain/permissions/rejectionMessages.ts'],
  ['EMPTY_LOOKUPS', 'presentation/messages/messageLookups.ts'],
  ['EMPTY_STRING_SET', 'presentation/messages/messageLookups.ts'],
  ['ensureToolResultPairing', 'bootstrap/toolResultPairing.ts'],
  ['extractTextContent', 'domain/conversation/messageText.ts'],
  [
    'filterOrphanedThinkingOnlyMessages',
    'bootstrap/recoveryMessageFiltering.ts',
  ],
  ['filterUnresolvedToolUses', 'domain/conversation/recoveryFilters.ts'],
  [
    'filterWhitespaceOnlyAssistantMessages',
    'bootstrap/recoveryMessageFiltering.ts',
  ],
  ['formatCommandInputTags', 'domain/conversation/localCommand.ts'],
  [
    'findLastCompactBoundaryIndex',
    'domain/conversation/compactBoundary.ts',
  ],
  ['getAssistantMessageText', 'domain/conversation/messageText.ts'],
  ['getContentText', 'domain/conversation/messageText.ts'],
  [
    'getMessagesAfterCompactBoundary',
    'bootstrap/compactBoundary.ts',
  ],
  ['getLastAssistantMessage', 'domain/conversation/messageHistory.ts'],
  [
    'getProgressMessagesFromLookup',
    'presentation/messages/messageLookups.ts',
  ],
  ['getSiblingToolUseIDs', 'presentation/messages/messageLookups.ts'],
  [
    'getSiblingToolUseIDsFromLookup',
    'presentation/messages/messageLookups.ts',
  ],
  ['getToolResultIDs', 'presentation/messages/messageLookups.ts'],
  ['getToolUseID', 'presentation/messages/messageLookups.ts'],
  ['getToolUseIDs', 'presentation/messages/messageLookups.ts'],
  ['getUserMessageText', 'domain/conversation/messageText.ts'],
  ['handleMessageFromStream', 'bootstrap/streamMessageHandling.ts'],
  ['hasSuccessfulToolCall', 'domain/conversation/messageHistory.ts'],
  [
    'hasToolCallsInLastAssistantTurn',
    'domain/conversation/messageHistory.ts',
  ],
  ['hasUnresolvedHooks', 'presentation/messages/messageLookups.ts'],
  [
    'hasUnresolvedHooksFromLookup',
    'presentation/messages/messageLookups.ts',
  ],
  ['INTERRUPT_MESSAGE', 'domain/conversation/messageText.ts'],
  ['INTERRUPT_MESSAGE_FOR_TOOL_USE', 'domain/conversation/messageText.ts'],
  [
    'isCompactBoundaryMessage',
    'domain/conversation/messageRules.ts',
  ],
  ['isEmptyMessageText', 'domain/conversation/messageText.ts'],
  ['isClassifierDenial', 'domain/permissions/rejectionMessages.ts'],
  ['isNotEmptyMessage', 'domain/conversation/messageRules.ts'],
  [
    'isSystemLocalCommandMessage',
    'domain/conversation/messageRules.ts',
  ],
  ['isSyntheticMessage', 'domain/conversation/messageRules.ts'],
  ['isThinkingMessage', 'domain/conversation/messageRules.ts'],
  ['isToolUseRequestMessage', 'domain/conversation/messageRules.ts'],
  ['isToolUseResultMessage', 'domain/conversation/messageRules.ts'],
  ['mergeAssistantMessages', 'infrastructure/messages/messageMerging.ts'],
  ['mergeUserContentBlocks', 'bootstrap/messageMerging.ts'],
  ['mergeUserMessages', 'bootstrap/messageMerging.ts'],
  ['mergeUserMessagesAndToolResults', 'bootstrap/messageMerging.ts'],
  ['MessageLookups', 'presentation/messages/messageLookups.ts'],
  ['NO_RESPONSE_REQUESTED', 'domain/conversation/messageText.ts'],
  [
    'normalizeAttachmentForAPI',
    'bootstrap/attachmentNormalization.ts',
  ],
  ['normalizeContentFromAPI', 'bootstrap/apiResponseContent.ts'],
  [
    'normalizeMessagesForAPI',
    'bootstrap/apiMessageNormalization.ts',
  ],
  ['normalizeMessages', 'domain/conversation/messageNormalization.ts'],
  ['PLAN_PHASE4_CONTROL', 'domain/conversation/modeReminders.ts'],
  ['PLAN_REJECTION_PREFIX', 'domain/permissions/rejectionMessages.ts'],
  [
    'prepareUserContent',
    'infrastructure/messages/userInputMessages.ts',
  ],
  ['REJECT_MESSAGE', 'domain/conversation/messageText.ts'],
  ['shouldShowUserMessage', 'bootstrap/userMessagePresentation.ts'],
  [
    'REJECT_MESSAGE_WITH_REASON_PREFIX',
    'domain/permissions/rejectionMessages.ts',
  ],
  ['textForResubmit', 'bootstrap/userMessagePresentation.ts'],
  [
    'reorderAttachmentsForAPI',
    'infrastructure/messages/apiMessagePreparation.ts',
  ],
  ['reorderMessagesInUI', 'presentation/messages/messageOrdering.ts'],
  [
    'stripAdvisorBlocks',
    'infrastructure/messages/advisorBlockFiltering.ts',
  ],
  [
    'stripCallerFieldFromAssistantMessage',
    'infrastructure/messages/apiMessagePreparation.ts',
  ],
  ['stripPromptXMLTags', 'domain/conversation/messageText.ts'],
  ['stripSignatureBlocks', 'bootstrap/signatureBlocks.ts'],
  [
    'stripToolReferenceBlocksFromUserMessage',
    'infrastructure/messages/apiMessagePreparation.ts',
  ],
  ['SUBAGENT_REJECT_MESSAGE', 'domain/permissions/rejectionMessages.ts'],
  [
    'SUBAGENT_REJECT_MESSAGE_WITH_REASON_PREFIX',
    'domain/permissions/rejectionMessages.ts',
  ],
  [
    'SYNTHETIC_TOOL_RESULT_PLACEHOLDER',
    'domain/conversation/toolResultPairing.ts',
  ],
  ['SYNTHETIC_MESSAGES', 'domain/conversation/messageText.ts'],
  ['SYNTHETIC_MODEL', 'domain/model/identity.ts'],
  ['StreamingThinking', 'bootstrap/streamMessageHandling.ts'],
  ['StreamingToolUse', 'bootstrap/streamMessageHandling.ts'],
  [
    'withMemoryCorrectionHint',
    'infrastructure/messages/memoryCorrectionHint.ts',
  ],
  ['wrapInSystemReminder', 'domain/conversation/systemReminder.ts'],
  ['wrapMessagesInSystemReminder', 'domain/conversation/systemReminder.ts'],
  ['wrapCommandText', 'domain/conversation/messageOriginText.ts'],
])
const MESSAGE_PREDICATES_FACADE_EXPORT_OWNERS = new Map([
  ['isHumanTurn', 'domain/conversation/messageRules.ts'],
])
const ATTACHMENTS_FACADE_EXPORT_OWNERS = new Map([
  [
    'createAttachmentMessage',
    'infrastructure/messages/createAttachmentMessage.ts',
  ],
  [
    'collectRecentSuccessfulTools',
    'domain/conversation/memorySelectionContext.ts',
  ],
  [
    'collectSurfacedMemories',
    'domain/conversation/memorySelectionContext.ts',
  ],
  [
    'filterDuplicateMemoryAttachments',
    'bootstrap/memoryAttachmentDeduplication.ts',
  ],
  [
    'tryGetPDFReference',
    'infrastructure/filesystem/pdfReferenceAttachment.ts',
  ],
  ['getDateChangeAttachments', 'bootstrap/dateChangeAttachment.ts'],
  ['getDirectoriesToProcess', 'bootstrap/nestedMemoryAttachments.ts'],
  ['memoryFilesToAttachments', 'bootstrap/nestedMemoryAttachments.ts'],
  [
    'getChangedFiles',
    'application/conversation/changedFileAttachments.ts',
  ],
  [
    'getVerifyPlanReminderTurnCount',
    'domain/conversation/reminderTurnCounts.ts',
  ],
  [
    'getCompactionReminderAttachment',
    'bootstrap/contextReminderAttachments.ts',
  ],
  [
    'getContextEfficiencyAttachment',
    'bootstrap/contextReminderAttachments.ts',
  ],
  ['extractAgentMentions', 'domain/conversation/mentions.ts'],
  ['extractAtMentionedFiles', 'domain/conversation/mentions.ts'],
  ['extractMcpResourceMentions', 'domain/conversation/mentions.ts'],
  ['parseAtMentionedFileLines', 'domain/conversation/mentions.ts'],
])
const HOOKS_FACADE_EXPORT_OWNERS = new Map([
  ['createBaseHookInput', 'bootstrap/baseHookInput.ts'],
  ['executeFileSuggestionCommand', 'bootstrap/hookHelperCommands.ts'],
  [
    'executeInstructionsLoadedHooks',
    'bootstrap/instructionsLoadedHooks.ts',
  ],
  ['executeStatusLineCommand', 'bootstrap/hookHelperCommands.ts'],
  [
    'executeUserPromptSubmitHooks',
    'bootstrap/userPromptSubmitHooks.ts',
  ],
  ['hasBlockingResult', 'application/hooks/hasBlockingResult.ts'],
  ['hasInstructionsLoadedHook', 'bootstrap/instructionsLoadedHooks.ts'],
  ['worktreeHookRuntime', 'bootstrap/worktreeHooks.ts'],
])
const AGENT_HOOK_FACADE_EXPORT_OWNERS = new Map([
  ['createAgentHookExecutor', 'execAgentHookCore.ts'],
])
const ADVISOR_FACADE_EXPORT_OWNERS = new Map([
  ['AdvisorBlock', 'domain/conversation/advisorBlocks.ts'],
  ['AdvisorServerToolUseBlock', 'domain/conversation/advisorBlocks.ts'],
  ['AdvisorToolResultBlock', 'domain/conversation/advisorBlocks.ts'],
  ['isAdvisorBlock', 'domain/conversation/advisorBlocks.ts'],
])
const IMAGE_VALIDATION_FACADE_EXPORT_OWNERS = new Map([
  ['ImageSizeError', 'infrastructure/messages/imageValidation.ts'],
  ['OversizedImage', 'infrastructure/messages/imageValidation.ts'],
  ['validateImagesForAPI', 'infrastructure/messages/imageValidation.ts'],
])
const TOOL_SEARCH_PROMPT_FACADE_EXPORT_OWNERS = new Map([
  ['TOOL_SEARCH_TOOL_NAME', 'tools/ToolSearchTool/constants.ts'],
])
const SKILL_PROMPT_FACADE_EXPORT_OWNERS = new Map([
  ['CHARS_PER_TOKEN', 'utils/skillListingFormatter.ts'],
  ['clearPromptCache', 'tools/SkillTool/skillPromptRuntime.ts'],
  ['DEFAULT_CHAR_BUDGET', 'utils/skillListingFormatter.ts'],
  ['formatCommandsWithinBudget', 'utils/skillListingFormatter.ts'],
  ['getCharBudget', 'utils/skillListingFormatter.ts'],
  ['getLimitedSkillToolCommands', 'bootstrap/skillCommandCatalog.ts'],
  ['getPrompt', 'tools/SkillTool/skillPromptRuntime.ts'],
  ['getSkillInfo', 'bootstrap/skillCommandCatalog.ts'],
  ['getSkillToolInfo', 'bootstrap/skillCommandCatalog.ts'],
  ['MAX_LISTING_DESC_CHARS', 'utils/skillListingFormatter.ts'],
  ['SKILL_BUDGET_CONTEXT_PERCENT', 'utils/skillListingFormatter.ts'],
])
const TOKEN_ESTIMATION_FACADE_EXPORT_OWNERS = new Map([
  ['bytesPerTokenForFileType', 'shared/text/tokenEstimation.ts'],
  ['countMessagesTokensWithAPI', 'bootstrap/apiTokenCounting.ts'],
  ['countTokensViaHaikuFallback', 'bootstrap/apiTokenCounting.ts'],
  ['countTokensWithAPI', 'bootstrap/apiTokenCounting.ts'],
  ['roughTokenCountEstimation', 'shared/text/tokenEstimation.ts'],
  ['roughTokenCountEstimationForFileType', 'shared/text/tokenEstimation.ts'],
  [
    'roughTokenCountEstimationForMessage',
    'bootstrap/roughTokenEstimation.ts',
  ],
  [
    'roughTokenCountEstimationForMessages',
    'bootstrap/roughTokenEstimation.ts',
  ],
])
const CONVERSATION_TOKENS_FACADE_EXPORT_OWNERS = new Map([
  [
    'doesMostRecentAssistantMessageExceed200k',
    'domain/conversation/tokenAccounting.ts',
  ],
  [
    'finalContextTokensFromLastResponse',
    'domain/conversation/tokenAccounting.ts',
  ],
  [
    'getAssistantMessageContentLength',
    'bootstrap/conversationTokens.ts',
  ],
  ['getCurrentUsage', 'domain/conversation/tokenAccounting.ts'],
  ['getTokenCountFromUsage', 'domain/conversation/tokenAccounting.ts'],
  ['getTokenUsage', 'domain/conversation/tokenAccounting.ts'],
  [
    'messageTokenCountFromLastAPIResponse',
    'domain/conversation/tokenAccounting.ts',
  ],
  ['tokenCountWithEstimation', 'bootstrap/conversationTokens.ts'],
  [
    'tokenCountFromLastAPIResponse',
    'domain/conversation/tokenAccounting.ts',
  ],
])
const CLAUDE_AI_LIMITS_FACADE_EXPORT_OWNERS = new Map([
  ['ClaudeAILimits', 'domain/rateLimits/model.ts'],
  ['checkQuotaStatus', 'bootstrap/quotaPreflight.ts'],
  ['currentLimits', 'application/rateLimits/state.ts'],
  ['emitStatusChange', 'bootstrap/quotaState.ts'],
  ['extractQuotaStatusFromError', 'bootstrap/quotaState.ts'],
  ['extractQuotaStatusFromHeaders', 'bootstrap/quotaState.ts'],
  ['getRateLimitErrorMessage', 'bootstrap/rateLimitMessages.ts'],
  [
    'getRateLimitDisplayName',
    'presentation/rateLimits/rateLimitMessages.ts',
  ],
  ['getRateLimitWarning', 'bootstrap/rateLimitMessages.ts'],
  ['getRawUtilization', 'application/rateLimits/state.ts'],
  ['getUsingOverageText', 'bootstrap/rateLimitMessages.ts'],
  ['OverageDisabledReason', 'domain/rateLimits/model.ts'],
  ['RateLimitType', 'domain/rateLimits/model.ts'],
  ['statusListeners', 'application/rateLimits/state.ts'],
])
const CLAUDE_AI_LIMITS_HOOK_FACADE_EXPORT_OWNERS = new Map([
  ['useClaudeAiLimits', 'presentation/rateLimits/useClaudeAiLimits.ts'],
])
const CLAUDE_API_FACADE_EXPORT_OWNERS = new Map([
  ['getAPIMetadata', 'bootstrap/apiRequestMetadata.ts'],
  ['getExtraBodyParams', 'bootstrap/apiRequestBody.ts'],
])
const BASH_COMMANDS_FACADE_EXPORT_OWNERS = new Map([
  ['clearCommandPrefixCaches', 'bootstrap/bashCommandPrefix.ts'],
  ['CommandPrefixResult', 'application/ports/commandPrefix.ts'],
  ['CommandSubcommandPrefixResult', 'application/ports/commandPrefix.ts'],
  ['extractOutputRedirections', 'infrastructure/shell/bashCommandParsing.ts'],
  ['filterControlOperators', 'infrastructure/shell/bashCommandParsing.ts'],
  ['getCommandSubcommandPrefix', 'bootstrap/bashCommandPrefix.ts'],
  ['isHelpCommand', 'infrastructure/shell/bashCommandParsing.ts'],
  [
    'isUnsafeCompoundCommand_DEPRECATED',
    'infrastructure/shell/bashCommandParsing.ts',
  ],
  ['splitCommand_DEPRECATED', 'infrastructure/shell/bashCommandParsing.ts'],
  ['splitCommandWithOperators', 'infrastructure/shell/bashCommandParsing.ts'],
])
const SHELL_PREFIX_FACADE_EXPORT_OWNERS = new Map([
  ['CommandPrefixResult', 'application/ports/commandPrefix.ts'],
  ['CommandSubcommandPrefixResult', 'application/ports/commandPrefix.ts'],
  [
    'createCommandPrefixExtractor',
    'infrastructure/shell/commandPrefixExtractor.ts',
  ],
  [
    'createSubcommandPrefixExtractor',
    'infrastructure/shell/commandPrefixExtractor.ts',
  ],
])
const SPAWN_MULTI_AGENT_FACADE_EXPORT_OWNERS = new Map([
  ['generateUniqueTeammateName', 'tools/shared/spawnMultiAgentCore.ts'],
  ['resolveTeammateModel', 'tools/shared/spawnMultiAgentCore.ts'],
  ['SpawnOutput', 'application/ports/teammateSpawn.ts'],
  ['SpawnTeammateConfig', 'application/ports/teammateSpawn.ts'],
  ['spawnTeammate', 'bootstrap/teammateSpawning.ts'],
])
const TEAMMATE_LAYOUT_FACADE_EXPORT_OWNERS = new Map([
  ['assignTeammateColor', 'application/teammates/colorAssignments.ts'],
  ['clearTeammateColors', 'application/teammates/colorAssignments.ts'],
  ['getTeammateColor', 'application/teammates/colorAssignments.ts'],
])
const STOP_TASK_FACADE_EXPORT_OWNERS = new Map([
  ['StopTaskError', 'application/tasks/stopTask.ts'],
  ['stopTask', 'bootstrap/taskStopping.ts'],
])
const LOCAL_MAIN_SESSION_TASK_FACADE_EXPORT_OWNERS = new Map([
  ['isMainSessionTask', 'domain/tasks/mainSession.ts'],
])
const SHELL_FACADE_EXPORT_OWNERS = new Map([['setCwd', 'utils/cwd.ts']])
const RENAME_COMMAND_FACADE_EXPORT_OWNERS = new Map([
  ['call', 'compatibility/commands/rename.ts'],
])
const TOOL_SEARCH_UTIL_FACADE_EXPORT_OWNERS = new Map([
  ['isToolReferenceBlock', 'domain/conversation/messageRules.ts'],
])
const VCR_FACADE_EXPORT_OWNERS = new Map([
  ['withTokenCountVCR', 'infrastructure/context/tokenCountVcr.ts'],
])
const ANALYZE_CONTEXT_FACADE_EXPORT_OWNERS = new Map([
  ['analyzeContextUsage', 'utils/contextUsageAnalysis.ts'],
  ['countMcpToolTokens', 'utils/contextUsageAnalysis.ts'],
  ['countToolDefinitionTokens', 'bootstrap/apiToolSchemas.ts'],
  ['TOOL_TOKEN_COUNT_OVERHEAD', 'domain/tools/tokenCounting.ts'],
])
const API_UTIL_FACADE_EXPORT_OWNERS = new Map([
  ['appendSystemContext', 'domain/context/requestContextProjection.ts'],
  ['CacheScope', 'domain/conversation/systemPromptProjection.ts'],
  ['countToolDefinitionTokens', 'bootstrap/apiToolSchemas.ts'],
  ['logAPIPrefix', 'bootstrap/apiSystemPrompt.ts'],
  ['prependUserContext', 'bootstrap/apiRequestContext.ts'],
  ['splitSysPromptPrefix', 'bootstrap/apiSystemPrompt.ts'],
  ['SystemPromptBlock', 'domain/conversation/systemPromptProjection.ts'],
  ['toolToAPISchema', 'bootstrap/apiToolSchemas.ts'],
])
const DIAGNOSTIC_TRACKING_FACADE_EXPORT_OWNERS = new Map([
  ['Diagnostic', 'domain/diagnostics/model.ts'],
  ['DiagnosticFile', 'domain/diagnostics/model.ts'],
  [
    'DiagnosticTrackingService',
    'infrastructure/diagnostics/ideDiagnosticTracker.ts',
  ],
  [
    'diagnosticTracker',
    'infrastructure/diagnostics/ideDiagnosticTracker.ts',
  ],
])
const AWAY_SUMMARY_FACADE_EXPORT_OWNERS = new Map([
  ['generateAwaySummary', 'bootstrap/awaySummary.ts'],
])
const AWAY_SUMMARY_HOOK_FACADE_EXPORT_OWNERS = new Map([
  ['useAwaySummary', 'bootstrap/awaySummaryHook.ts'],
])
const RATE_LIMIT_MESSAGES_FACADE_EXPORT_OWNERS = new Map([
  ['getRateLimitErrorMessage', 'bootstrap/rateLimitMessages.ts'],
  ['getRateLimitMessage', 'bootstrap/rateLimitMessages.ts'],
  ['getRateLimitWarning', 'bootstrap/rateLimitMessages.ts'],
  ['getUsingOverageText', 'bootstrap/rateLimitMessages.ts'],
  [
    'isRateLimitErrorMessage',
    'presentation/rateLimits/rateLimitMessages.ts',
  ],
  ['RateLimitMessage', 'presentation/rateLimits/rateLimitMessages.ts'],
  [
    'RATE_LIMIT_ERROR_PREFIXES',
    'presentation/rateLimits/rateLimitMessages.ts',
  ],
])
const NOTIFIER_FACADE_EXPORT_OWNERS = new Map([
  ['NotificationOptions', 'application/notifications/sendNotification.ts'],
  ['sendNotification', 'bootstrap/notification.ts'],
])
const PREVENT_SLEEP_FACADE_EXPORT_OWNERS = new Map([
  ['forceStopPreventSleep', 'bootstrap/preventSleep.ts'],
  ['startPreventSleep', 'bootstrap/preventSleep.ts'],
  ['stopPreventSleep', 'bootstrap/preventSleep.ts'],
])
const INTERNAL_LOGGING_FACADE_EXPORT_OWNERS = new Map([
  ['getContainerId', 'bootstrap/internalLogging.ts'],
  ['logPermissionContextForAnts', 'bootstrap/internalLogging.ts'],
])
const FIRST_TOKEN_DATE_FACADE_EXPORT_OWNERS = new Map([
  [
    'fetchAndStoreClaudeCodeFirstTokenDate',
    'bootstrap/firstTokenDate.ts',
  ],
])
const DUMP_PROMPTS_FACADE_EXPORT_OWNERS = new Map([
  ['addApiRequestToCache', 'bootstrap/dumpPrompts.ts'],
  ['clearAllDumpState', 'bootstrap/dumpPrompts.ts'],
  ['clearApiRequestCache', 'bootstrap/dumpPrompts.ts'],
  ['clearDumpState', 'bootstrap/dumpPrompts.ts'],
  ['createDumpPromptsFetch', 'bootstrap/dumpPrompts.ts'],
  ['getDumpPromptsPath', 'bootstrap/dumpPrompts.ts'],
  ['getLastApiRequests', 'bootstrap/dumpPrompts.ts'],
])
const PROMPT_CACHE_BREAK_FACADE_EXPORT_OWNERS = new Map([
  ['CACHE_TTL_1HOUR_MS', 'bootstrap/promptCacheBreakDetection.ts'],
  ['PromptStateSnapshot', 'bootstrap/promptCacheBreakDetection.ts'],
  ['checkResponseForCacheBreak', 'bootstrap/promptCacheBreakDetection.ts'],
  ['cleanupAgentTracking', 'bootstrap/promptCacheBreakDetection.ts'],
  ['notifyCacheDeletion', 'bootstrap/promptCacheBreakDetection.ts'],
  ['notifyCompaction', 'bootstrap/promptCacheBreakDetection.ts'],
  ['recordPromptState', 'bootstrap/promptCacheBreakDetection.ts'],
  [
    'resetPromptCacheBreakDetection',
    'bootstrap/promptCacheBreakDetection.ts',
  ],
])
const API_LOGGING_FACADE_EXPORT_OWNERS = new Map([
  ['EMPTY_USAGE', 'services/api/emptyUsage.ts'],
  ['GlobalCacheStrategy', 'domain/telemetry/apiLogging.ts'],
  ['NonNullableUsage', 'entrypoints/sdk/sdkUtilityTypes.ts'],
  ['logAPIError', 'bootstrap/apiLogging.ts'],
  ['logAPIQuery', 'bootstrap/apiLogging.ts'],
  ['logAPISuccessAndDuration', 'bootstrap/apiLogging.ts'],
])
const API_RETRY_FACADE_EXPORT_OWNERS = new Map([
  ['BASE_DELAY_MS', 'shared/retry/backoff.ts'],
  ['CannotRetryError', 'domain/api/retryPolicy.ts'],
  ['FallbackTriggeredError', 'domain/api/retryPolicy.ts'],
  ['getDefaultMaxRetries', 'bootstrap/apiRetry.ts'],
  ['getRetryDelay', 'shared/retry/backoff.ts'],
  ['is529Error', 'infrastructure/api/retryErrorInspection.ts'],
  [
    'parseMaxTokensContextOverflowError',
    'shared/errors/apiErrorRules.ts',
  ],
  ['RetryContext', 'domain/api/retryPolicy.ts'],
  ['withRetry', 'bootstrap/apiRetry.ts'],
])
const SESSION_INGRESS_FACADE_EXPORT_OWNERS = new Map([
  ['appendSessionLog', 'bootstrap/sessionIngress.ts'],
  ['clearAllSessions', 'bootstrap/sessionIngress.ts'],
  ['clearSession', 'bootstrap/sessionIngress.ts'],
  ['getSessionLogs', 'bootstrap/sessionIngress.ts'],
  ['getSessionLogsViaOAuth', 'bootstrap/sessionIngress.ts'],
  ['getTeleportEvents', 'bootstrap/sessionIngress.ts'],
])
const PLUGIN_CACHE_FACADE_EXPORT_OWNERS = new Map([
  ['cleanupOrphanedPluginVersionsInBackground', 'bootstrap/pluginCaches.ts'],
  ['clearAllCaches', 'bootstrap/pluginCaches.ts'],
  ['clearAllPluginCaches', 'bootstrap/pluginCaches.ts'],
  [
    'markPluginVersionOrphaned',
    'infrastructure/plugins/orphanedVersionStorage.ts',
  ],
])
const CONVERSATION_CONTEXT_FACADE_EXPORT_OWNERS = new Map([
  ['getGitStatus', 'bootstrap/conversationContext.ts'],
  ['getSystemContext', 'bootstrap/conversationContext.ts'],
  ['getSystemPromptInjection', 'bootstrap/conversationContext.ts'],
  ['getUserContext', 'bootstrap/conversationContext.ts'],
  ['setSystemPromptInjection', 'bootstrap/conversationContext.ts'],
])
const SESSION_LIFECYCLE_HOOKS_FACADE_EXPORT_OWNERS = new Map([
  ['processSessionStartHooks', 'bootstrap/sessionLifecycleHooks.ts'],
  ['processSetupHooks', 'bootstrap/sessionLifecycleHooks.ts'],
  ['takeInitialUserMessage', 'bootstrap/sessionLifecycleHooks.ts'],
])
const PERMISSION_SETUP_FACADE_EXPORT_OWNERS = new Map([
  ['AutoModeEnabledState', 'domain/permissions/autoModeGate.ts'],
  [
    'AutoModeGateCheckResult',
    'bootstrap/autoModeGate.ts',
  ],
  [
    'AutoModeUnavailableReason',
    'bootstrap/permissionModeTransitions.ts',
  ],
  ['DangerousPermissionInfo', 'bootstrap/dangerousPermissions.ts'],
  [
    'findDangerousClassifierPermissions',
    'bootstrap/dangerousPermissions.ts',
  ],
  ['findOverlyBroadBashPermissions', 'bootstrap/dangerousPermissions.ts'],
  [
    'findOverlyBroadPowerShellPermissions',
    'bootstrap/dangerousPermissions.ts',
  ],
  ['isDangerousBashPermission', 'bootstrap/dangerousPermissions.ts'],
  [
    'isDangerousPowerShellPermission',
    'bootstrap/dangerousPermissions.ts',
  ],
  ['isDangerousTaskPermission', 'bootstrap/dangerousPermissions.ts'],
  ['isAutoModeGateEnabled', 'bootstrap/permissionModeTransitions.ts'],
  ['parseToolListFromCLI', 'domain/permissions/toolList.ts'],
  ['getAutoModeEnabledState', 'bootstrap/autoModeGate.ts'],
  ['getAutoModeEnabledStateIfCached', 'bootstrap/autoModeGate.ts'],
  [
    'getAutoModeUnavailableNotification',
    'bootstrap/autoModeGateNotification.ts',
  ],
  ['isOverlyBroadBashAllowRule', 'bootstrap/dangerousPermissions.ts'],
  [
    'isOverlyBroadPowerShellAllowRule',
    'bootstrap/dangerousPermissions.ts',
  ],
  ['removeDangerousPermissions', 'bootstrap/dangerousPermissions.ts'],
  [
    'getAutoModeUnavailableReason',
    'bootstrap/permissionModeTransitions.ts',
  ],
  [
    'prepareContextForPlanMode',
    'bootstrap/permissionModeTransitions.ts',
  ],
  ['restoreDangerousPermissions', 'bootstrap/dangerousPermissions.ts'],
  ['hasAutoModeOptInAnySource', 'bootstrap/autoModeGate.ts'],
  ['shouldPlanUseAutoMode', 'bootstrap/permissionModeTransitions.ts'],
  [
    'stripDangerousPermissionsForAutoMode',
    'bootstrap/dangerousPermissions.ts',
  ],
  ['transitionPermissionMode', 'bootstrap/permissionModeTransitions.ts'],
  ['transitionPlanAutoMode', 'bootstrap/permissionModeTransitions.ts'],
  ['verifyAutoModeGateAccess', 'bootstrap/autoModeGate.ts'],
])
const PERMISSIONS_FACADE_EXPORT_OWNERS = new Map([
  [
    'applyPermissionRulesToPermissionContext',
    'utils/permissions/permissionRuntime.ts',
  ],
  [
    'checkRuleBasedPermissions',
    'utils/permissions/permissionRuntime.ts',
  ],
  [
    'createHasPermissionsToUseTool',
    'utils/permissions/permissionRuntime.ts',
  ],
  [
    'createPermissionRequestMessage',
    'bootstrap/permissionRequestMessage.ts',
  ],
  ['deletePermissionRule', 'utils/permissions/permissionRuntime.ts'],
  ['filterDeniedAgents', 'utils/permissions/permissionRuntime.ts'],
  ['getAllowRules', 'utils/permissions/permissionRuntime.ts'],
  ['getAskRuleForTool', 'utils/permissions/permissionRuntime.ts'],
  ['getAskRules', 'utils/permissions/permissionRuntime.ts'],
  ['getDenyRuleForAgent', 'utils/permissions/permissionRuntime.ts'],
  ['getDenyRuleForTool', 'utils/permissions/permissionRuntime.ts'],
  ['getDenyRules', 'utils/permissions/permissionRuntime.ts'],
  [
    'getRuleByContentsForTool',
    'utils/permissions/permissionRuntime.ts',
  ],
  [
    'getRuleByContentsForToolName',
    'bootstrap/permissionRuleSelection.ts',
  ],
  ['hasPermissionsToUseTool', 'bootstrap/permissionRequestHooks.ts'],
  [
    'permissionRuleSourceDisplayString',
    'utils/permissions/permissionRuntime.ts',
  ],
  [
    'syncPermissionRulesFromDisk',
    'utils/permissions/permissionRuntime.ts',
  ],
  ['toolAlwaysAllowedRule', 'utils/permissions/permissionRuntime.ts'],
])
const MCP_CONFIG_FACADE_EXPORT_OWNERS = new Map([
  ['addMcpConfig', 'bootstrap/mcpConfigMutations.ts'],
  [
    'areMcpConfigsAllowedWithEnterpriseMcpConfig',
    'domain/mcp/serverPolicy.ts',
  ],
  ['dedupClaudeAiMcpServers', 'bootstrap/mcpConfigDeduplication.ts'],
  [
    'doesEnterpriseMcpConfigExist',
    'bootstrap/mcpConfigMutations.ts',
  ],
  ['filterMcpServersByPolicy', 'bootstrap/mcpServerPolicy.ts'],
  ['dedupPluginMcpServers', 'bootstrap/mcpConfigDeduplication.ts'],
  ['getEnterpriseMcpFilePath', 'bootstrap/mcpConfigScopes.ts'],
  ['getAllMcpConfigs', 'bootstrap/claudeCodeMcpConfigs.ts'],
  ['getClaudeCodeMcpConfigs', 'bootstrap/claudeCodeMcpConfigs.ts'],
  ['getMcpConfigsByScope', 'bootstrap/mcpConfigScopes.ts'],
  ['getMcpConfigByName', 'bootstrap/mcpConfigLookup.ts'],
  ['getMcpServerSignature', 'infrastructure/mcp/configIdentity.ts'],
  [
    'getProjectMcpConfigsFromCwd',
    'bootstrap/mcpConfigScopes.ts',
  ],
  ['isMcpServerDisabled', 'bootstrap/mcpServerEnablement.ts'],
  ['parseMcpConfig', 'infrastructure/mcp/configParser.ts'],
  [
    'parseMcpConfigFromFilePath',
    'infrastructure/mcp/configParser.ts',
  ],
  ['setMcpServerEnabled', 'bootstrap/mcpServerEnablement.ts'],
  [
    'shouldAllowManagedMcpServersOnly',
    'bootstrap/mcpServerPolicy.ts',
  ],
  ['unwrapCcrProxyUrl', 'domain/mcp/configIdentity.ts'],
  ['removeMcpConfig', 'bootstrap/mcpConfigMutations.ts'],
])
const IDE_FACADE_EXPORT_OWNERS = new Map([
  ['DetectedIDEInfo', 'application/ide/discoverIdeConnections.ts'],
  [
    'IdeExtensionInstallationStatus',
    'application/ide/initializeIdeIntegration.ts',
  ],
  ['IdeType', 'domain/ide/identity.ts'],
  ['callIdeRpc', 'infrastructure/ide/rpcClient.ts'],
  ['cleanupStaleIdeLockfiles', 'bootstrap/ideLockfileCleanup.ts'],
  ['closeOpenDiffs', 'bootstrap/ideMcpConnection.ts'],
  ['detectIDEs', 'bootstrap/ideConnectionDiscovery.ts'],
  ['detectRunningIDEs', 'bootstrap/ideRunningDetection.ts'],
  ['detectRunningIDEsCached', 'bootstrap/ideRunningDetection.ts'],
  ['findAvailableIDE', 'bootstrap/ideConnectionDiscovery.ts'],
  ['getConnectedIdeClient', 'domain/ide/mcpConnection.ts'],
  ['getConnectedIdeName', 'bootstrap/ideMcpConnection.ts'],
  ['getIdeClientName', 'bootstrap/ideMcpConnection.ts'],
  ['getIdeLockfilesPaths', 'infrastructure/ide/lockfileStorage.ts'],
  ['getSortedIdeLockfiles', 'infrastructure/ide/lockfileStorage.ts'],
  ['getTerminalIdeType', 'bootstrap/ideTerminal.ts'],
  [
    'hasAccessToIDEExtensionDiffFeature',
    'domain/ide/mcpConnection.ts',
  ],
  ['initializeIdeIntegration', 'bootstrap/ideIntegration.ts'],
  ['isCursorInstalled', 'infrastructure/ide/extensionInstallation.ts'],
  [
    'isIDEExtensionInstalled',
    'infrastructure/ide/extensionInstallation.ts',
  ],
  ['isJetBrainsIde', 'domain/ide/identity.ts'],
  ['isSupportedJetBrainsTerminal', 'bootstrap/ideTerminal.ts'],
  ['isSupportedTerminal', 'bootstrap/ideTerminal.ts'],
  ['isSupportedVSCodeTerminal', 'bootstrap/ideTerminal.ts'],
  ['isVSCodeIde', 'domain/ide/identity.ts'],
  ['isVSCodeInstalled', 'infrastructure/ide/extensionInstallation.ts'],
  ['isWindsurfInstalled', 'infrastructure/ide/extensionInstallation.ts'],
  [
    'maybeInstallIDEExtension',
    'infrastructure/ide/extensionInstallation.ts',
  ],
  [
    'maybeNotifyIDEConnected',
    'infrastructure/ide/connectionNotification.ts',
  ],
  ['resetDetectRunningIDEs', 'bootstrap/ideRunningDetection.ts'],
  ['toIDEDisplayName', 'domain/ide/identity.ts'],
])
const DANGEROUS_PATTERNS_FACADE_EXPORT_OWNERS = new Map([
  [
    'CROSS_PLATFORM_CODE_EXEC',
    'domain/permissions/dangerousRulePolicy.ts',
  ],
  ['DANGEROUS_BASH_PATTERNS', 'bootstrap/dangerousPermissions.ts'],
])
const SESSION_NAME_GENERATOR_FACADE_EXPORT_OWNERS = new Map([
  ['generateSessionName', 'bootstrap/sessionNameGeneration.ts'],
])
const SESSION_TITLE_FACADE_EXPORT_OWNERS = new Map([
  ['extractConversationText', 'domain/session/sessionName.ts'],
])
const EXIT_PLAN_PERMISSION_FACADE_EXPORT_OWNERS = new Map([
  ['buildPermissionUpdates', 'bootstrap/planPermissionUpdates.ts'],
])
const TOOL_REGISTRY_FACADE_EXPORT_OWNERS = new Map([
  ['ALL_AGENT_DISALLOWED_TOOLS', 'constants/tools.ts'],
  ['ASYNC_AGENT_ALLOWED_TOOLS', 'constants/tools.ts'],
  ['COORDINATOR_MODE_ALLOWED_TOOLS', 'constants/tools.ts'],
  ['CUSTOM_AGENT_DISALLOWED_TOOLS', 'constants/tools.ts'],
])
const SEND_MESSAGE_TOOL_FACADE_EXPORT_OWNERS = new Map([
  ['BroadcastOutput', 'SendMessageToolCore.ts'],
  ['Input', 'SendMessageToolCore.ts'],
  ['MessageOutput', 'SendMessageToolCore.ts'],
  ['MessageRouting', 'SendMessageToolCore.ts'],
  ['RequestOutput', 'SendMessageToolCore.ts'],
  ['ResponseOutput', 'SendMessageToolCore.ts'],
  ['SendMessageTool', 'tools.ts'],
  ['SendMessageToolOutput', 'SendMessageToolCore.ts'],
  ['SendMessageToolRuntime', 'SendMessageToolCore.ts'],
])
const RESUME_AGENT_FACADE_EXPORT_OWNERS = new Map([
  ['resumeAgentBackground', 'resumeAgentCore.ts'],
  ['ResumeAgentParams', 'resumeAgentCore.ts'],
  ['ResumeAgentResult', 'resumeAgentCore.ts'],
  ['ResumeAgentRuntime', 'resumeAgentCore.ts'],
])
const COMMANDS_FACADE_EXPORT_OWNERS = new Map([
  [
    'clearCommandMemoizationCaches',
    'bootstrap/commandCatalogCache.ts',
  ],
  ['clearCommandsCache', 'bootstrap/commandCatalogCache.ts'],
])
const QUERY_RUNTIME_FACADE_EXPORT_OWNERS = new Map([
  ['requireQueryDeps', 'application/ports/queryDeps.ts'],
])
const COMPACT_FACADE_EXPORT_OWNERS = new Map(
  [
    'annotateBoundaryWithPreservedSegment',
    'buildPostCompactMessages',
    'compactConversation',
    'CompactAttachmentServices',
    'CompactForkRunner',
    'CompactionResult',
    'createAsyncAgentAttachmentsIfNeeded',
    'createCompactCanUseTool',
    'createPlanAttachmentIfNeeded',
    'createPlanModeAttachmentIfNeeded',
    'createPostCompactFileAttachments',
    'createSkillAttachmentIfNeeded',
    'ERROR_MESSAGE_INCOMPLETE_RESPONSE',
    'ERROR_MESSAGE_NOT_ENOUGH_MESSAGES',
    'ERROR_MESSAGE_PROMPT_TOO_LONG',
    'ERROR_MESSAGE_USER_ABORT',
    'mergeHookInstructions',
    'partialCompactConversation',
    'POST_COMPACT_MAX_FILES_TO_RESTORE',
    'POST_COMPACT_MAX_TOKENS_PER_FILE',
    'POST_COMPACT_MAX_TOKENS_PER_SKILL',
    'POST_COMPACT_SKILLS_TOKEN_BUDGET',
    'POST_COMPACT_TOKEN_BUDGET',
    'RecompactionInfo',
    'stripImagesFromMessages',
    'stripReinjectedAttachments',
    'truncateHeadForPTLRetry',
  ].map(name => [name, 'services/compact/compactCore.ts']),
)
const PROCESS_SLASH_COMMAND_FACADE_EXPORT_OWNERS = new Map([
  ['formatSkillLoadingMetadata', 'domain/conversation/localCommand.ts'],
])
const CONTEXT_COMMANDS_FACADE_EXPORT_OWNERS = new Map([
  ['createContextCommands', 'commands/context/commandDefinitions.ts'],
])
const CONTEXT_INTERACTIVE_FACADE_EXPORT_OWNERS = new Map([
  ['call', 'commands/context/contextCommand.tsx'],
])
const CONTEXT_NON_INTERACTIVE_FACADE_EXPORT_OWNERS = new Map([
  ['call', 'commands/context/contextNonInteractiveCommand.ts'],
  [
    'collectContextData',
    'commands/context/contextNonInteractiveCommand.ts',
  ],
])
const COMPATIBILITY_EXPORT_OWNERS = new Map([
  [APP_STATE_FACADE, APP_STATE_FACADE_EXPORT_OWNERS],
  [APP_STATE_STORE_FACADE, APP_STATE_STORE_FACADE_EXPORT_OWNERS],
  [MESSAGE_FACADE, MESSAGE_FACADE_EXPORT_OWNERS],
  [ADVISOR_FACADE, ADVISOR_FACADE_EXPORT_OWNERS],
  [IMAGE_VALIDATION_FACADE, IMAGE_VALIDATION_FACADE_EXPORT_OWNERS],
  [MESSAGE_PREDICATES_FACADE, MESSAGE_PREDICATES_FACADE_EXPORT_OWNERS],
  [ATTACHMENTS_FACADE, ATTACHMENTS_FACADE_EXPORT_OWNERS],
  [HOOKS_FACADE, HOOKS_FACADE_EXPORT_OWNERS],
  [AGENT_HOOK_FACADE, AGENT_HOOK_FACADE_EXPORT_OWNERS],
  [TOOL_SEARCH_PROMPT_FACADE, TOOL_SEARCH_PROMPT_FACADE_EXPORT_OWNERS],
  [SKILL_PROMPT_FACADE, SKILL_PROMPT_FACADE_EXPORT_OWNERS],
  [TOKEN_ESTIMATION_FACADE, TOKEN_ESTIMATION_FACADE_EXPORT_OWNERS],
  [
    CONVERSATION_TOKENS_FACADE,
    CONVERSATION_TOKENS_FACADE_EXPORT_OWNERS,
  ],
  [CLAUDE_AI_LIMITS_FACADE, CLAUDE_AI_LIMITS_FACADE_EXPORT_OWNERS],
  [CLAUDE_API_FACADE, CLAUDE_API_FACADE_EXPORT_OWNERS],
  [API_UTIL_FACADE, API_UTIL_FACADE_EXPORT_OWNERS],
  [BASH_COMMANDS_FACADE, BASH_COMMANDS_FACADE_EXPORT_OWNERS],
  [SHELL_PREFIX_FACADE, SHELL_PREFIX_FACADE_EXPORT_OWNERS],
  [SPAWN_MULTI_AGENT_FACADE, SPAWN_MULTI_AGENT_FACADE_EXPORT_OWNERS],
  [TEAMMATE_LAYOUT_FACADE, TEAMMATE_LAYOUT_FACADE_EXPORT_OWNERS],
  [STOP_TASK_FACADE, STOP_TASK_FACADE_EXPORT_OWNERS],
  [
    LOCAL_MAIN_SESSION_TASK_FACADE,
    LOCAL_MAIN_SESSION_TASK_FACADE_EXPORT_OWNERS,
  ],
  [SHELL_FACADE, SHELL_FACADE_EXPORT_OWNERS],
  [RENAME_COMMAND_FACADE, RENAME_COMMAND_FACADE_EXPORT_OWNERS],
  [TOOL_SEARCH_UTIL_FACADE, TOOL_SEARCH_UTIL_FACADE_EXPORT_OWNERS],
  [VCR_FACADE, VCR_FACADE_EXPORT_OWNERS],
  [ANALYZE_CONTEXT_FACADE, ANALYZE_CONTEXT_FACADE_EXPORT_OWNERS],
  [
    DIAGNOSTIC_TRACKING_FACADE,
    DIAGNOSTIC_TRACKING_FACADE_EXPORT_OWNERS,
  ],
  [AWAY_SUMMARY_FACADE, AWAY_SUMMARY_FACADE_EXPORT_OWNERS],
  [AWAY_SUMMARY_HOOK_FACADE, AWAY_SUMMARY_HOOK_FACADE_EXPORT_OWNERS],
  [RATE_LIMIT_MESSAGES_FACADE, RATE_LIMIT_MESSAGES_FACADE_EXPORT_OWNERS],
  [NOTIFIER_FACADE, NOTIFIER_FACADE_EXPORT_OWNERS],
  [PREVENT_SLEEP_FACADE, PREVENT_SLEEP_FACADE_EXPORT_OWNERS],
  [INTERNAL_LOGGING_FACADE, INTERNAL_LOGGING_FACADE_EXPORT_OWNERS],
  [FIRST_TOKEN_DATE_FACADE, FIRST_TOKEN_DATE_FACADE_EXPORT_OWNERS],
  [DUMP_PROMPTS_FACADE, DUMP_PROMPTS_FACADE_EXPORT_OWNERS],
  [
    PROMPT_CACHE_BREAK_FACADE,
    PROMPT_CACHE_BREAK_FACADE_EXPORT_OWNERS,
  ],
  [API_LOGGING_FACADE, API_LOGGING_FACADE_EXPORT_OWNERS],
  [API_RETRY_FACADE, API_RETRY_FACADE_EXPORT_OWNERS],
  [
    SESSION_INGRESS_FACADE,
    SESSION_INGRESS_FACADE_EXPORT_OWNERS,
  ],
  [PLUGIN_CACHE_FACADE, PLUGIN_CACHE_FACADE_EXPORT_OWNERS],
  [
    CONVERSATION_CONTEXT_FACADE,
    CONVERSATION_CONTEXT_FACADE_EXPORT_OWNERS,
  ],
  [
    SESSION_LIFECYCLE_HOOKS_FACADE,
    SESSION_LIFECYCLE_HOOKS_FACADE_EXPORT_OWNERS,
  ],
  [PERMISSION_SETUP_FACADE, PERMISSION_SETUP_FACADE_EXPORT_OWNERS],
  [PERMISSIONS_FACADE, PERMISSIONS_FACADE_EXPORT_OWNERS],
  [MCP_CONFIG_FACADE, MCP_CONFIG_FACADE_EXPORT_OWNERS],
  [IDE_FACADE, IDE_FACADE_EXPORT_OWNERS],
  [
    DANGEROUS_PATTERNS_FACADE,
    DANGEROUS_PATTERNS_FACADE_EXPORT_OWNERS,
  ],
  [
    SESSION_NAME_GENERATOR_FACADE,
    SESSION_NAME_GENERATOR_FACADE_EXPORT_OWNERS,
  ],
  [SESSION_TITLE_FACADE, SESSION_TITLE_FACADE_EXPORT_OWNERS],
  [EXIT_PLAN_PERMISSION_FACADE, EXIT_PLAN_PERMISSION_FACADE_EXPORT_OWNERS],
  [TOOL_REGISTRY_FACADE, TOOL_REGISTRY_FACADE_EXPORT_OWNERS],
  [
    SEND_MESSAGE_TOOL_FACADE,
    SEND_MESSAGE_TOOL_FACADE_EXPORT_OWNERS,
  ],
  [RESUME_AGENT_FACADE, RESUME_AGENT_FACADE_EXPORT_OWNERS],
  [COMMANDS_FACADE, COMMANDS_FACADE_EXPORT_OWNERS],
  [QUERY_RUNTIME_FACADE, QUERY_RUNTIME_FACADE_EXPORT_OWNERS],
  [COMPACT_FACADE, COMPACT_FACADE_EXPORT_OWNERS],
  [
    PROCESS_SLASH_COMMAND_FACADE,
    PROCESS_SLASH_COMMAND_FACADE_EXPORT_OWNERS,
  ],
  [CONTEXT_COMMANDS_FACADE, CONTEXT_COMMANDS_FACADE_EXPORT_OWNERS],
  [CONTEXT_INTERACTIVE_FACADE, CONTEXT_INTERACTIVE_FACADE_EXPORT_OWNERS],
  [
    CONTEXT_NON_INTERACTIVE_FACADE,
    CONTEXT_NON_INTERACTIVE_FACADE_EXPORT_OWNERS,
  ],
  [
    CLAUDE_AI_LIMITS_HOOK_FACADE,
    CLAUDE_AI_LIMITS_HOOK_FACADE_EXPORT_OWNERS,
  ],
])
const LAYER_NAMES = new Set([
  'bootstrap',
  'presentation',
  'application',
  'domain',
  'infrastructure',
  'shared',
  'compatibility',
])

// These rules only apply to modules that have already moved under a target
// layer. Legacy modules remain outside the map until their callers migrate.
const ALLOWED_LAYER_IMPORTS: Record<string, ReadonlySet<string>> = {
  shared: new Set(['shared']),
  domain: new Set(['domain', 'shared']),
  application: new Set(['application', 'domain', 'shared']),
  infrastructure: new Set([
    'infrastructure',
    'application',
    'domain',
    'shared',
  ]),
  presentation: new Set(['presentation', 'application', 'domain', 'shared']),
  bootstrap: new Set([
    'bootstrap',
    'presentation',
    'application',
    'domain',
    'infrastructure',
    'shared',
    'compatibility',
  ]),
  compatibility: new Set([
    'bootstrap',
    'presentation',
    'application',
    'domain',
    'infrastructure',
    'shared',
    'compatibility',
  ]),
}

const SIDE_EFFECT_FREE_LAYERS = new Set([
  'presentation',
  'application',
  'domain',
  'shared',
])
const FORBIDDEN_RUNTIME_MODULES = new Set([
  'fs',
  'fs/promises',
  'node:fs',
  'node:fs/promises',
  'child_process',
  'node:child_process',
  'net',
  'node:net',
  'http',
  'node:http',
  'https',
  'node:https',
  'dns',
  'node:dns',
  'tls',
  'node:tls',
  'worker_threads',
  'node:worker_threads',
])
const CONCRETE_SDK_PREFIXES = [
  '@anthropic-ai/',
  '@aws-sdk/',
  '@modelcontextprotocol/',
]

function loaderFor(path: string): 'ts' | 'tsx' | 'js' | 'jsx' {
  if (path.endsWith('.tsx')) return 'tsx'
  if (path.endsWith('.jsx')) return 'jsx'
  if (path.endsWith('.js')) return 'js'
  return 'ts'
}

function moduleCandidates(path: string): string[] {
  let base = normalize(path)
  if (base.endsWith('.jsx')) base = base.slice(0, -4)
  if (base.endsWith('.js')) base = base.slice(0, -3)
  return [
    base,
    `${base}.ts`,
    `${base}.tsx`,
    `${base}.js`,
    `${base}.jsx`,
    `${base}.mjs`,
    `${base}.cjs`,
    join(base, 'index.ts'),
    join(base, 'index.tsx'),
    join(base, 'index.js'),
  ]
}

function resolveLocalImport(
  importer: string,
  specifier: string,
  sourceFiles: ReadonlySet<string>,
): string | null {
  const base = specifier.startsWith('src/')
    ? specifier
    : specifier.startsWith('.')
      ? join(dirname(importer), specifier)
      : null
  if (!base) return null
  return (
    moduleCandidates(base).find(candidate => sourceFiles.has(candidate)) ?? null
  )
}

function isRepositoryFile(path: string): boolean {
  try {
    return statSync(join(ROOT, path)).isFile()
  } catch {
    return false
  }
}

export function classifyLocalImport(
  importer: string,
  specifier: string,
  sourceFiles: ReadonlySet<string>,
  isFile: (path: string) => boolean = isRepositoryFile,
): LocalImportResolution {
  const base = specifier.startsWith('src/')
    ? specifier
    : specifier.startsWith('.')
      ? join(dirname(importer), specifier)
      : null
  if (!base) return { kind: 'external' }

  const candidates = moduleCandidates(base)
  const sourceTarget = candidates.find(candidate => sourceFiles.has(candidate))
  if (sourceTarget) return { kind: 'source', target: sourceTarget }

  const nonSourceTarget = candidates.find(isFile)
  return nonSourceTarget
    ? { kind: 'non-source', target: nonSourceTarget }
    : { kind: 'unresolved' }
}

function layerFor(path: string): string | null {
  const first = path.split('/')[1]
  return first && LAYER_NAMES.has(first) ? first : null
}

export function getLayerDependencyViolation(
  importer: string,
  target: string,
): string | null {
  const importerLayer = layerFor(importer)
  const targetLayer = layerFor(target)
  if (
    !importerLayer ||
    !targetLayer ||
    ALLOWED_LAYER_IMPORTS[importerLayer]!.has(targetLayer)
  ) {
    return null
  }
  return `${importer} -> ${target} (${importerLayer} -> ${targetLayer})`
}

export function getLayerPurityViolations(
  importer: string,
  source: string,
  imports: ReadonlyArray<{ path: string }>,
): string[] {
  const layer = layerFor(importer)
  if (
    !layer ||
    !SIDE_EFFECT_FREE_LAYERS.has(layer) ||
    importer.includes('.test.')
  ) {
    return []
  }

  const violations: string[] = []
  if (
    /\bprocess\.(?:env|cwd|exit(?:Code)?|kill)\b/u.test(source) ||
    /\bBun\./u.test(source) ||
    /\bDeno\./u.test(source) ||
    /(?:globalThis\.)?fetch\s*\(/u.test(source)
  ) {
    violations.push(`${importer} uses a process, runtime, or network global`)
  }

  for (const imported of imports) {
    if (
      FORBIDDEN_RUNTIME_MODULES.has(imported.path) ||
      imported.path.startsWith('bun:')
    ) {
      violations.push(
        `${importer} imports forbidden runtime module ${imported.path}`,
      )
    }
    if (
      CONCRETE_SDK_PREFIXES.some(prefix => imported.path.startsWith(prefix))
    ) {
      violations.push(`${importer} imports concrete SDK ${imported.path}`)
    }
  }

  return [...new Set(violations)].sort()
}

function findNamedImports(
  source: string,
): Array<{ names: string[]; specifier: string }> {
  const imports: Array<{ names: string[]; specifier: string }> = []
  const pattern =
    /import\s+(?:type\s+)?\{([^}]*)\}\s+from\s+(['"])([^'"]+)\2/g

  for (const match of source.matchAll(pattern)) {
    imports.push({
      names: match[1]!
        .split(',')
        .map(name =>
          name
            .trim()
            .replace(/^type\s+/, '')
            .split(/\s+as\s+/)[0]!
            .trim(),
        )
        .filter(Boolean),
      specifier: match[3]!,
    })
  }

  return imports
}

export function findTypeOnlyImportSpecifiers(source: string): string[] {
  const specifiers = new Set<string>()
  const declarationPattern =
    /(?:^|\n)\s*(?:import|export)\s+type\s+(?:\{[\s\S]*?\}|\*\s*(?:as\s+[\w$]+)?|[\w$]+)\s+from\s+(['"])([^'"]+)\1/g

  for (const match of source.matchAll(declarationPattern)) {
    specifiers.add(match[2]!)
  }
  return [...specifiers].sort()
}

export function getDeclaredLayerDependencyViolations(
  importer: string,
  source: string,
  sourceFiles: ReadonlySet<string>,
): string[] {
  const specifiers = new Set([
    ...findNamedImports(source).map(imported => imported.specifier),
    ...findTypeOnlyImportSpecifiers(source),
  ])
  const violations: string[] = []
  for (const specifier of specifiers) {
    const target = resolveLocalImport(importer, specifier, sourceFiles)
    if (!target) continue
    const violation = getLayerDependencyViolation(importer, target)
    if (violation) violations.push(violation)
  }
  return [...new Set(violations)].sort()
}

function stronglyConnectedComponents(
  graph: ReadonlyMap<string, ReadonlySet<string>>,
): string[][] {
  let index = 0
  const stack: string[] = []
  const onStack = new Set<string>()
  const indices = new Map<string, number>()
  const lowLinks = new Map<string, number>()
  const components: string[][] = []

  const visit = (node: string): void => {
    indices.set(node, index)
    lowLinks.set(node, index)
    index += 1
    stack.push(node)
    onStack.add(node)

    for (const dependency of graph.get(node) ?? []) {
      if (!indices.has(dependency)) {
        visit(dependency)
        lowLinks.set(
          node,
          Math.min(lowLinks.get(node)!, lowLinks.get(dependency)!),
        )
      } else if (onStack.has(dependency)) {
        lowLinks.set(
          node,
          Math.min(lowLinks.get(node)!, indices.get(dependency)!),
        )
      }
    }

    if (lowLinks.get(node) !== indices.get(node)) return

    const component: string[] = []
    let current: string
    do {
      current = stack.pop()!
      onStack.delete(current)
      component.push(current)
    } while (current !== node)
    if (component.length > 1) components.push(component)
  }

  for (const file of graph.keys()) {
    if (!indices.has(file)) visit(file)
  }

  return components
}

async function buildGraph(): Promise<{
  stats: GraphStats
  layerViolations: string[]
  layerPurityViolations: string[]
  compatibilityFacadeImports: string[]
  unresolvedLocalImports: string[]
}> {
  const sourceFiles = [
    ...new Bun.Glob(SOURCE_GLOB).scanSync({ cwd: ROOT, absolute: false }),
  ].sort()
  const sourceSet = new Set(sourceFiles)
  const allGraph = new Map<string, Set<string>>(
    sourceFiles.map(file => [file, new Set<string>()]),
  )
  const staticGraph = new Map<string, Set<string>>(
    sourceFiles.map(file => [file, new Set<string>()]),
  )
  const layerViolations: string[] = []
  const layerPurityViolations: string[] = []
  const compatibilityFacadeImports: string[] = []
  const unresolvedLocalImportEdges = new Set<string>()
  let nonSourceLocalImports = 0
  let unresolvedLocalImports = 0

  for (const importer of sourceFiles) {
    const source = await Bun.file(join(ROOT, importer)).text()
    layerViolations.push(
      ...getDeclaredLayerDependencyViolations(importer, source, sourceSet),
    )
    const namedCompatibilityTargets = new Set<string>()
    for (const imported of findNamedImports(source)) {
      const target = resolveLocalImport(importer, imported.specifier, sourceSet)
      const exportOwners = target
        ? COMPATIBILITY_EXPORT_OWNERS.get(target)
        : undefined
      const dedicatedImports = exportOwners
        ? imported.names.flatMap(name => {
            const owner = exportOwners.get(name)
            return owner ? [`${name} -> ${owner}`] : []
          })
        : []
      const facadeImportAllowed =
        (target === MCP_CONFIG_FACADE &&
          isMcpConfigFacadeImportAllowed(importer)) ||
        (target === IDE_FACADE && isIdeFacadeImportAllowed(importer))
      if (
        target &&
        exportOwners &&
        dedicatedImports.length > 0 &&
        !facadeImportAllowed
      ) {
        namedCompatibilityTargets.add(target)
        compatibilityFacadeImports.push(
          `${importer} imports ${dedicatedImports.join(', ')} from ${target}`,
        )
      }
    }
    const imports = new Bun.Transpiler({ loader: loaderFor(importer) }).scanImports(
      source,
    ) as Array<{ kind: ImportKind; path: string }>
    layerPurityViolations.push(
      ...getLayerPurityViolations(importer, source, imports),
    )

    for (const imported of imports) {
      const resolution = classifyLocalImport(
        importer,
        imported.path,
        sourceSet,
      )
      if (resolution.kind !== 'source') {
        if (resolution.kind === 'non-source') nonSourceLocalImports += 1
        if (resolution.kind === 'unresolved') {
          unresolvedLocalImports += 1
          unresolvedLocalImportEdges.add(`${importer} -> ${imported.path}`)
        }
        continue
      }
      const target = resolution.target

      if (
        target === MCP_CONFIG_FACADE &&
        !namedCompatibilityTargets.has(target) &&
        !isMcpConfigFacadeImportAllowed(importer)
      ) {
        compatibilityFacadeImports.push(
          `${importer} imports the MCP compatibility facade instead of its owning module`,
        )
      }

      if (
        target === IDE_FACADE &&
        !namedCompatibilityTargets.has(target) &&
        !isIdeFacadeImportAllowed(importer)
      ) {
        compatibilityFacadeImports.push(
          `${importer} imports the IDE compatibility facade instead of its owning module`,
        )
      }

      allGraph.get(importer)!.add(target)
      if (imported.kind === 'import-statement') {
        staticGraph.get(importer)!.add(target)
      }

      const violation = getLayerDependencyViolation(importer, target)
      if (violation) layerViolations.push(violation)
    }
  }

  const staticCycles = stronglyConnectedComponents(staticGraph)
  const allCycles = stronglyConnectedComponents(allGraph)
  const edgeCount = (graph: ReadonlyMap<string, ReadonlySet<string>>): number =>
    [...graph.values()].reduce((total, dependencies) => total + dependencies.size, 0)

  return {
    stats: {
      sourceFiles: sourceFiles.length,
      staticEdges: edgeCount(staticGraph),
      allEdges: edgeCount(allGraph),
      staticCycleComponents: staticCycles.length,
      staticCyclicNodes: staticCycles.reduce(
        (total, component) => total + component.length,
        0,
      ),
      staticLargestCycle: Math.max(0, ...staticCycles.map(c => c.length)),
      allCycleComponents: allCycles.length,
      allCyclicNodes: allCycles.reduce(
        (total, component) => total + component.length,
        0,
      ),
      allLargestCycle: Math.max(0, ...allCycles.map(c => c.length)),
      nonSourceLocalImports,
      unresolvedLocalImports,
    },
    layerViolations: [...new Set(layerViolations)].sort(),
    layerPurityViolations,
    compatibilityFacadeImports,
    unresolvedLocalImports: [...unresolvedLocalImportEdges].sort(),
  }
}

function loadBaseline(): Baseline {
  return JSON.parse(readFileSync(BASELINE_PATH, 'utf8')) as Baseline
}

type CycleMetrics = Pick<
  GraphStats,
  | 'staticCyclicNodes'
  | 'staticLargestCycle'
  | 'allCyclicNodes'
  | 'allLargestCycle'
>

export function getCycleMetricRegressions(
  stats: CycleMetrics,
  baseline: CycleMetrics,
): string[] {
  const regressions: string[] = []
  const metrics: Array<[keyof CycleMetrics, string]> = [
    ['staticCyclicNodes', 'static cyclic nodes'],
    ['staticLargestCycle', 'largest static cycle'],
    ['allCyclicNodes', 'all-import cyclic nodes'],
    ['allLargestCycle', 'largest all-import cycle'],
  ]
  for (const [key, label] of metrics) {
    if (stats[key] > baseline[key]) {
      regressions.push(`${label}: ${baseline[key]} -> ${stats[key]}`)
    }
  }
  return regressions
}

export function getUnexpectedUnresolvedImports(
  unresolvedImports: readonly string[],
  knownUnresolvedImports: readonly string[],
): string[] {
  const known = new Set(knownUnresolvedImports)
  return [...new Set(unresolvedImports)]
    .filter(importPath => !known.has(importPath))
    .sort()
}

function reportAndValidate(stats: GraphStats, baseline: Baseline): void {
  console.log(`architecture source files: ${stats.sourceFiles}`)
  console.log(`architecture static edges: ${stats.staticEdges}`)
  console.log(`architecture all local edges: ${stats.allEdges}`)
  console.log(
    `architecture cycles: static=${stats.staticCycleComponents} (nodes ${stats.staticCyclicNodes}, max ${stats.staticLargestCycle}), all=${stats.allCycleComponents} (nodes ${stats.allCyclicNodes}, max ${stats.allLargestCycle})`,
  )
  console.log(`non-source local imports: ${stats.nonSourceLocalImports}`)
  console.log(`unresolved local imports: ${stats.unresolvedLocalImports}`)

  const regressions = getCycleMetricRegressions(stats, baseline)

  if (regressions.length > 0) {
    throw new Error(`architecture baseline regressions:\n- ${regressions.join('\n- ')}`)
  }
}

async function main(): Promise<void> {
  const {
    stats,
    layerViolations,
    layerPurityViolations,
    compatibilityFacadeImports,
    unresolvedLocalImports,
  } = await buildGraph()
  const baseline = loadBaseline()
  reportAndValidate(stats, baseline)

  const unexpectedUnresolvedImports = getUnexpectedUnresolvedImports(
    unresolvedLocalImports,
    baseline.knownUnresolvedLocalImports,
  )
  if (unexpectedUnresolvedImports.length > 0) {
    throw new Error(
      `unregistered unresolved local imports:\n- ${unexpectedUnresolvedImports.join('\n- ')}`,
    )
  }

  if (layerPurityViolations.length > 0) {
    throw new Error(
      `layer purity violations:\n- ${layerPurityViolations.join('\n- ')}`,
    )
  }

  if (layerViolations.length > 0) {
    throw new Error(
      `layer dependency violations:\n- ${layerViolations.join('\n- ')}`,
    )
  }

  if (compatibilityFacadeImports.length > 0) {
    throw new Error(
      `compatibility imports must use their owning modules:\n- ${compatibilityFacadeImports.join('\n- ')}`,
    )
  }

  console.log('architecture dependency check: passed')
}

if (import.meta.main) await main()
