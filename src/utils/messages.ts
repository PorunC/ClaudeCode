import { feature } from 'bun:bundle'
import type {
  ContentBlock,
  ContentBlockParam,
  RedactedThinkingBlock,
  RedactedThinkingBlockParam,
  TextBlockParam,
  ThinkingBlock,
  ThinkingBlockParam,
  ToolResultBlockParam,
  ToolUseBlock,
  ToolUseBlockParam,
} from '@anthropic-ai/sdk/resources/index.mjs'
import type { UUID } from 'crypto'
import last from 'lodash-es/last.js'
import {
  type AnalyticsMetadata_I_VERIFIED_THIS_IS_NOT_CODE_OR_FILEPATHS,
  logEvent,
} from 'src/services/analytics/index.js'
import { companionIntroText } from '../buddy/prompt.js'
import {
  CANCEL_MESSAGE,
  extractTextContent,
  getAssistantMessageText,
  getContentText,
  getUserMessageText,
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
import type {
  AssistantMessage,
  AttachmentMessage,
  Message,
  MessageOrigin,
  NormalizedAssistantMessage,
  NormalizedMessage,
  NormalizedUserMessage,
  SystemLocalCommandMessage,
  SystemMessage,
  UserMessage,
} from '../types/message.js'
import { isAgentSwarmsEnabled } from './agentSwarmsEnabled.js'
import {
  type Attachment,
  memoryHeader,
} from './attachments.js'
import { quote } from './bash/shellQuote.js'
import { jsonStringify } from './slowOperations.js'
import { isSystemLocalCommandMessage } from '../domain/conversation/messageRules.js'
export { deriveShortMessageId } from '../domain/conversation/ids.js'
export { PLAN_PHASE4_CONTROL } from '../domain/conversation/modeReminders.js'
import { wrapCommandText } from '../domain/conversation/messageOriginText.js'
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
import { AGENT_TOOL_NAME } from 'src/tools/AgentTool/constants.js'
import { BashTool } from 'src/tools/BashTool/BashTool.js'
import { MAX_LINES_TO_READ } from 'src/tools/FileReadTool/prompt.js'
import type { DeepImmutable } from 'src/types/utils.js'
import {
  COMMAND_ARGS_TAG,
  COMMAND_NAME_TAG,
} from '../constants/xml.js'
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
import { stripIdeContextTags } from './displayTags.js'
import { logMCPDebug } from './log.js'
import { isTodoV2Enabled } from './tasks.js'
import { extractTag } from '../shared/text/extractTag.js'
export { extractTag } from '../shared/text/extractTag.js'

// Lazy import to avoid circular dependency (teammateMailbox -> teammate -> ... -> messages)
function getTeammateMailbox(): typeof import('./teammateMailbox.js') {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  return require('./teammateMailbox.js')
}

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

export function normalizeMessagesForAPI(
  messages: Message[],
  tools: Tools = [],
): (UserMessage | AssistantMessage)[] {
  // Build set of available tool names for filtering unavailable tool references
  const availableToolNames = new Set(tools.map(t => t.name))

  // First, reorder attachments to bubble up until they hit a tool result or assistant message
  // Then strip virtual messages — they're display-only (e.g. REPL inner tool
  // calls) and must never reach the API.
  const reorderedMessages = reorderAttachmentsForAPI(messages).filter(
    m => !((m.type === 'user' || m.type === 'assistant') && m.isVirtual),
  )

  // Build a map from error text → which block types to strip from the preceding user message.
  const errorToBlockTypes: Record<string, Set<string>> = {
    [getPdfTooLargeErrorMessage()]: new Set(['document']),
    [getPdfPasswordProtectedErrorMessage()]: new Set(['document']),
    [getPdfInvalidErrorMessage()]: new Set(['document']),
    [getImageTooLargeErrorMessage()]: new Set(['image']),
    [getRequestTooLargeErrorMessage()]: new Set(['document', 'image']),
  }

  // Walk the reordered messages to build a targeted strip map:
  // userMessageUUID → set of block types to strip from that message.
  const stripTargets = new Map<string, Set<string>>()
  for (let i = 0; i < reorderedMessages.length; i++) {
    const msg = reorderedMessages[i]!
    if (!isSyntheticApiErrorMessage(msg)) {
      continue
    }
    // Determine which error this is
    const errorText =
      Array.isArray(msg.message.content) &&
      msg.message.content[0]?.type === 'text'
        ? msg.message.content[0].text
        : undefined
    if (!errorText) {
      continue
    }
    const blockTypesToStrip = errorToBlockTypes[errorText]
    if (!blockTypesToStrip) {
      continue
    }
    // Walk backward to find the nearest preceding isMeta user message
    for (let j = i - 1; j >= 0; j--) {
      const candidate = reorderedMessages[j]!
      if (candidate.type === 'user' && candidate.isMeta) {
        const existing = stripTargets.get(candidate.uuid)
        if (existing) {
          for (const t of blockTypesToStrip) {
            existing.add(t)
          }
        } else {
          stripTargets.set(candidate.uuid, new Set(blockTypesToStrip))
        }
        break
      }
      // Skip over other synthetic error messages or non-meta messages
      if (isSyntheticApiErrorMessage(candidate)) {
        continue
      }
      // Stop if we hit an assistant message or non-meta user message
      break
    }
  }

  const result: (UserMessage | AssistantMessage)[] = []
  reorderedMessages
    .filter(
      (
        _,
      ): _ is
        | UserMessage
        | AssistantMessage
        | AttachmentMessage
        | SystemLocalCommandMessage => {
        if (
          _.type === 'progress' ||
          (_.type === 'system' && !isSystemLocalCommandMessage(_)) ||
          isSyntheticApiErrorMessage(_)
        ) {
          return false
        }
        return true
      },
    )
    .forEach(message => {
      switch (message.type) {
        case 'system': {
          // local_command system messages need to be included as user messages
          // so the model can reference previous command output in later turns
          const userMsg = createUserMessage({
            content: message.content,
            uuid: message.uuid,
            timestamp: message.timestamp,
          })
          const lastMessage = last(result)
          if (lastMessage?.type === 'user') {
            result[result.length - 1] = mergeUserMessages(lastMessage, userMsg)
            return
          }
          result.push(userMsg)
          return
        }
        case 'user': {
          // Merge consecutive user messages because Bedrock doesn't support
          // multiple user messages in a row; 1P API does and merges them
          // into a single user turn

          // When tool search is NOT enabled, strip all tool_reference blocks from
          // tool_result content, as these are only valid with the tool search beta.
          // When tool search IS enabled, strip only tool_reference blocks for
          // tools that no longer exist (e.g., MCP server was disconnected).
          let normalizedMessage = message
          if (!isToolSearchEnabledOptimistic()) {
            normalizedMessage = stripToolReferenceBlocksFromUserMessage(message)
          } else {
            normalizedMessage = stripUnavailableToolReferencesFromUserMessage(
              message,
              availableToolNames,
            )
          }

          // Strip document/image blocks from the specific meta user message that
          // preceded a PDF/image/request-too-large error, to prevent re-sending
          // the problematic content on every subsequent API call.
          const typesToStrip = stripTargets.get(normalizedMessage.uuid)
          if (typesToStrip && normalizedMessage.isMeta) {
            const content = normalizedMessage.message.content
            if (Array.isArray(content)) {
              const filtered = content.filter(
                block => !typesToStrip.has(block.type),
              )
              if (filtered.length === 0) {
                // All content blocks were stripped; skip this message entirely
                return
              }
              if (filtered.length < content.length) {
                normalizedMessage = {
                  ...normalizedMessage,
                  message: {
                    ...normalizedMessage.message,
                    content: filtered,
                  },
                }
              }
            }
          }

          // Server renders tool_reference expansion as <functions>...</functions>
          // (same tags as the system prompt's tool block). When this is at the
          // prompt tail, capybara models sample the stop sequence at ~10% (A/B:
          // 21/200 vs 0/200 on v3-prod). A sibling text block inserts a clean
          // "\n\nHuman: ..." turn boundary. Injected here (API-prep) rather than
          // stored in the message so it never renders in the REPL, and is
          // auto-skipped when strip* above removes all tool_reference content.
          // Must be a sibling, NOT inside tool_result.content — mixing text with
          // tool_reference inside the block is a server ValueError.
          // Idempotent: query.ts calls this per-tool-result; the output flows
          // back through here via claude.ts on the next API request. The first
          // pass's sibling gets a \n[id:xxx] suffix from appendMessageTag below,
          // so startsWith matches both bare and tagged forms.
          //
          // Gated OFF when tengu_toolref_defer_j8m is active — that gate
          // enables relocateToolReferenceSiblings in post-processing below,
          // which moves existing siblings to a later non-ref message instead
          // of adding one here. This injection is itself one of the patterns
          // that gets relocated, so skipping it saves a scan. When gate is
          // off, this is the fallback (same as pre-#21049 main).
          if (
            !messageNormalizationRuntime.isToolReferenceDeferralEnabled()
          ) {
            const contentAfterStrip = normalizedMessage.message.content
            if (
              Array.isArray(contentAfterStrip) &&
              !contentAfterStrip.some(
                b =>
                  b.type === 'text' &&
                  b.text.startsWith(TOOL_REFERENCE_TURN_BOUNDARY),
              ) &&
              contentHasToolReference(contentAfterStrip)
            ) {
              normalizedMessage = {
                ...normalizedMessage,
                message: {
                  ...normalizedMessage.message,
                  content: [
                    ...contentAfterStrip,
                    { type: 'text', text: TOOL_REFERENCE_TURN_BOUNDARY },
                  ],
                },
              }
            }
          }

          // If the last message is also a user message, merge them
          const lastMessage = last(result)
          if (lastMessage?.type === 'user') {
            result[result.length - 1] = mergeUserMessages(
              lastMessage,
              normalizedMessage,
            )
            return
          }

          // Otherwise, add the message normally
          result.push(normalizedMessage)
          return
        }
        case 'assistant': {
          // Normalize tool inputs for API (strip fields like plan from ExitPlanModeV2)
          // When tool search is NOT enabled, we must strip tool_search-specific fields
          // like 'caller' from tool_use blocks, as these are only valid with the
          // tool search beta header
          const toolSearchEnabled = isToolSearchEnabledOptimistic()
          const normalizedMessage: AssistantMessage = {
            ...message,
            message: {
              ...message.message,
              content: message.message.content.map(block => {
                if (block.type === 'tool_use') {
                  const tool = tools.find(t => toolMatchesName(t, block.name))
                  const normalizedInput = tool
                    ? normalizeToolInputForAPI(
                        tool,
                        block.input as Record<string, unknown>,
                      )
                    : block.input
                  const canonicalName = tool?.name ?? block.name

                  // When tool search is enabled, preserve all fields including 'caller'
                  if (toolSearchEnabled) {
                    return {
                      ...block,
                      name: canonicalName,
                      input: normalizedInput,
                    }
                  }

                  // When tool search is NOT enabled, explicitly construct tool_use
                  // block with only standard API fields to avoid sending fields like
                  // 'caller' that may be stored in sessions from tool search runs
                  return {
                    type: 'tool_use' as const,
                    id: block.id,
                    name: canonicalName,
                    input: normalizedInput,
                  }
                }
                return block
              }),
            },
          }

          // Find a previous assistant message with the same message ID and merge.
          // Walk backwards, skipping tool results and different-ID assistants,
          // since concurrent agents (teammates) can interleave streaming content
          // blocks from multiple API responses with different message IDs.
          for (let i = result.length - 1; i >= 0; i--) {
            const msg = result[i]!

            if (msg.type !== 'assistant' && !isToolResultMessage(msg)) {
              break
            }

            if (msg.type === 'assistant') {
              if (msg.message.id === normalizedMessage.message.id) {
                result[i] = mergeAssistantMessages(msg, normalizedMessage)
                return
              }
              continue
            }
          }

          result.push(normalizedMessage)
          return
        }
        case 'attachment': {
          const rawAttachmentMessage = normalizeAttachmentForAPI(
            message.attachment,
          )
          const attachmentMessage =
            messageNormalizationRuntime.isSystemReminderSmooshingEnabled()
              ? rawAttachmentMessage.map(ensureSystemReminderWrap)
              : rawAttachmentMessage

          // If the last message is also a user message, merge them
          const lastMessage = last(result)
          if (lastMessage?.type === 'user') {
            result[result.length - 1] = attachmentMessage.reduce(
              (p, c) => mergeUserMessagesAndToolResults(p, c),
              lastMessage,
            )
            return
          }

          result.push(...attachmentMessage)
          return
        }
      }
    })

  // Relocate text siblings off tool_reference messages — prevents the
  // anomalous two-consecutive-human-turns pattern that teaches the model
  // to emit the stop sequence after tool results. See #21049.
  // Runs after merge (siblings are in place) and before ID tagging (so
  // tags reflect final positions). When gate is OFF, this is a noop and
  // the TOOL_REFERENCE_TURN_BOUNDARY injection above serves as fallback.
  const relocated =
    messageNormalizationRuntime.isToolReferenceDeferralEnabled()
      ? relocateToolReferenceSiblings(result)
      : result

  // Filter orphaned thinking-only assistant messages (likely introduced by
  // compaction slicing away intervening messages between a failed streaming
  // response and its retry). Without this, consecutive assistant messages with
  // mismatched thinking block signatures cause API 400 errors.
  const withFilteredOrphans = filterOrphanedThinkingOnlyMessages(relocated)

  // Order matters: strip trailing thinking first, THEN filter whitespace-only
  // messages. The reverse order has a bug: a message like [text("\n\n"), thinking("...")]
  // survives the whitespace filter (has a non-text block), then thinking stripping
  // removes the thinking block, leaving [text("\n\n")] — which the API rejects.
  //
  // These multi-pass normalizations are inherently fragile — each pass can create
  // conditions a prior pass was meant to handle. Consider unifying into a single
  // pass that cleans content, then validates in one shot.
  const withFilteredThinking =
    filterTrailingThinkingFromLastAssistant(withFilteredOrphans)
  const withFilteredWhitespace =
    filterWhitespaceOnlyAssistantMessages(withFilteredThinking)
  const withNonEmpty = ensureNonEmptyAssistantContent(withFilteredWhitespace)

  // filterOrphanedThinkingOnlyMessages doesn't merge adjacent users (whitespace
  // filter does, but only when IT fires). Merge here so smoosh can fold the
  // SR-text sibling that hoistToolResults produces. The smoosh itself folds
  // <system-reminder>-prefixed text siblings into the adjacent tool_result.
  // Gated together: the merge exists solely to feed the smoosh; running it
  // ungated changes VCR fixture hashes for @-mention scenarios (adjacent
  // [prompt, attachment] users) without any benefit when the smoosh is off.
  const smooshed =
    messageNormalizationRuntime.isSystemReminderSmooshingEnabled()
      ? smooshSystemReminderSiblings(mergeAdjacentUserMessages(withNonEmpty))
      : withNonEmpty

  // Unconditional — catches transcripts persisted before smooshIntoToolResult
  // learned to filter on is_error. Without this a resumed session with an
  // image-in-error tool_result 400s forever.
  const sanitized = sanitizeErrorToolResultContent(smooshed)

  // Append message ID tags for snip tool visibility (after all merging,
  // so tags always match the surviving message's messageId field).
  // Skip in test mode — tags change message content hashes, breaking
  // VCR fixture lookup. Gate must match SnipTool.isEnabled() — don't
  // inject [id:] tags when the tool isn't available (confuses the model
  // and wastes tokens on every non-meta user message for every ant).
  if (messageNormalizationRuntime.shouldAppendMessageIds()) {
    for (let i = 0; i < sanitized.length; i++) {
      if (sanitized[i]!.type === 'user') {
        sanitized[i] = appendMessageTagToUserMessage(
          sanitized[i] as UserMessage,
        )
      }
    }
  }

  // Validate all images are within API size limits before sending
  messageNormalizationRuntime.validateImages(sanitized)

  return sanitized
}

function isToolResultMessage(msg: Message): boolean {
  if (msg.type !== 'user') {
    return false
  }
  const content = msg.message.content
  if (typeof content === 'string') return false
  return content.some(block => block.type === 'tool_result')
}

export function textForResubmit(
  msg: UserMessage,
): { text: string; mode: 'bash' | 'prompt' } | null {
  const content = getUserMessageText(msg)
  if (content === null) return null
  const bash = extractTag(content, 'bash-input')
  if (bash) return { text: bash, mode: 'bash' }
  const cmd = extractTag(content, COMMAND_NAME_TAG)
  if (cmd) {
    const args = extractTag(content, COMMAND_ARGS_TAG) ?? ''
    return { text: `${cmd} ${args}`, mode: 'prompt' }
  }
  return { text: stripIdeContextTags(content), mode: 'prompt' }
}

export function normalizeAttachmentForAPI(
  attachment: Attachment,
): UserMessage[] {
  if (isAgentSwarmsEnabled()) {
    if (attachment.type === 'teammate_mailbox') {
      return [
        createUserMessage({
          content: getTeammateMailbox().formatTeammateMessages(
            attachment.messages,
          ),
          isMeta: true,
        }),
      ]
    }
    if (attachment.type === 'team_context') {
      return [
        createUserMessage({
          content: `<system-reminder>
# Team Coordination

You are a teammate in team "${attachment.teamName}".

**Your Identity:**
- Name: ${attachment.agentName}

**Team Resources:**
- Team config: ${attachment.teamConfigPath}
- Task list: ${attachment.taskListPath}

**Team Leader:** The team lead's name is "team-lead". Send updates and completion notifications to them.

Read the team config to discover your teammates' names. Check the task list periodically. Create new tasks when work should be divided. Mark tasks resolved when complete.

**IMPORTANT:** Always refer to teammates by their NAME (e.g., "team-lead", "analyzer", "researcher"), never by UUID. When messaging, use the name directly:

\`\`\`json
{
  "to": "team-lead",
  "message": "Your message here",
  "summary": "Brief 5-10 word preview"
}
\`\`\`
</system-reminder>`,
          isMeta: true,
        }),
      ]
    }
  }


  // skill_discovery handled here (not in the switch) so the 'skill_discovery'
  // string literal lives inside a feature()-guarded block. A case label can't
  // be gated, but this pattern can — same approach as teammate_mailbox above.
  if (feature('EXPERIMENTAL_SKILL_SEARCH')) {
    if (attachment.type === 'skill_discovery') {
      if (attachment.skills.length === 0) return []
      const lines = attachment.skills.map(s => `- ${s.name}: ${s.description}`)
      return wrapMessagesInSystemReminder([
        createUserMessage({
          content:
            `Skills relevant to your task:\n\n${lines.join('\n')}\n\n` +
            `These skills encode project-specific conventions. ` +
            `Invoke via Skill("<name>") for complete instructions.`,
          isMeta: true,
        }),
      ])
    }
  }

  // eslint-disable-next-line @typescript-eslint/switch-exhaustiveness-check -- teammate_mailbox/team_context/skill_discovery/bagel_console handled above
  // biome-ignore lint/nursery/useExhaustiveSwitchCases: teammate_mailbox/team_context/max_turns_reached/skill_discovery/bagel_console handled above, can't add case for dead code elimination
  switch (attachment.type) {
    case 'directory': {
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
    case 'edited_text_file':
      return getAttachmentReminderMessages(attachment)
    case 'file': {
      const fileContent = attachment.content as FileReadToolOutput
      switch (fileContent.type) {
        case 'image': {
          return wrapMessagesInSystemReminder([
            createToolUseMessage(
              FileReadTool.name,
              { file_path: attachment.filename },
              jsonStringify,
            ),
            createToolResultMessage(FileReadTool, fileContent, jsonStringify),
          ])
        }
        case 'text': {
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
                    isMeta: true, // only claude will see this
                  }),
                ]
              : []),
          ])
        }
        case 'notebook': {
          return wrapMessagesInSystemReminder([
            createToolUseMessage(
              FileReadTool.name,
              { file_path: attachment.filename },
              jsonStringify,
            ),
            createToolResultMessage(FileReadTool, fileContent, jsonStringify),
          ])
        }
        case 'pdf': {
          // PDFs are handled via supplementalContent in the tool result
          return wrapMessagesInSystemReminder([
            createToolUseMessage(
              FileReadTool.name,
              { file_path: attachment.filename },
              jsonStringify,
            ),
            createToolResultMessage(FileReadTool, fileContent, jsonStringify),
          ])
        }
      }
      break
    }
    case 'compact_file_reference':
    case 'pdf_reference':
    case 'selected_lines_in_ide':
    case 'opened_file_in_ide':
    case 'plan_file_reference':
    case 'invoked_skills':
    case 'todo_reminder':
      return getAttachmentReminderMessages(attachment)
    case 'task_reminder': {
      if (!isTodoV2Enabled()) {
        return []
      }
      return getAttachmentReminderMessages(attachment)
    }
    case 'nested_memory':
      return getAttachmentReminderMessages(attachment)
    case 'relevant_memories': {
      return wrapMessagesInSystemReminder(
        attachment.memories.map(m => {
          // Use the header stored at attachment-creation time so the
          // rendered bytes are stable across turns (prompt-cache hit).
          // Fall back to recomputing for resumed sessions that predate
          // the stored-header field.
          const header = m.header ?? memoryHeader(m.path, m.mtimeMs)
          return createUserMessage({
            content: `${header}\n\n${m.content}`,
            isMeta: true,
          })
        }),
      )
    }
    case 'dynamic_skill':
    case 'skill_listing':
      return getAttachmentReminderMessages(attachment)
    case 'queued_command': {
      // Prefer explicit origin carried from the queue; fall back to commandMode
      // for task notifications (which predate origin).
      const origin: MessageOrigin | undefined =
        attachment.origin ??
        (attachment.commandMode === 'task-notification'
          ? { kind: 'task-notification' }
          : undefined)

      // Only hide from the transcript if the queued command was itself
      // system-generated. Human input drained mid-turn has no origin and no
      // QueuedCommand.isMeta — it should stay visible. Previously this
      // hardcoded isMeta:true, which hid user-typed messages in brief mode
      // (filterForBriefTool) and in normal mode (shouldShowUserMessage).
      const metaProp =
        origin !== undefined || attachment.isMeta
          ? ({ isMeta: true } as const)
          : {}

      if (Array.isArray(attachment.prompt)) {
        // Handle content blocks (may include images)
        const textContent = attachment.prompt
          .filter((block): block is TextBlockParam => block.type === 'text')
          .map(block => block.text)
          .join('\n')

        const imageBlocks = attachment.prompt.filter(
          block => block.type === 'image',
        )

        const content: ContentBlockParam[] = [
          {
            type: 'text',
            text: wrapCommandText(textContent, origin),
          },
          ...imageBlocks,
        ]

        return wrapMessagesInSystemReminder([
          createUserMessage({
            content,
            ...metaProp,
            origin,
            uuid: attachment.source_uuid,
          }),
        ])
      }

      // String prompt
      return wrapMessagesInSystemReminder([
        createUserMessage({
          content: wrapCommandText(String(attachment.prompt), origin),
          ...metaProp,
          origin,
          uuid: attachment.source_uuid,
        }),
      ])
    }
    case 'output_style': {
      const outputStyle =
        OUTPUT_STYLE_CONFIG[
          attachment.style as keyof typeof OUTPUT_STYLE_CONFIG
        ]
      if (!outputStyle) {
        return []
      }
      return wrapMessagesInSystemReminder([
        createUserMessage({
          content: `${outputStyle.name} output style is active. Remember to follow the specific guidelines for this style.`,
          isMeta: true,
        }),
      ])
    }
    case 'diagnostics': {
      if (attachment.files.length === 0) return []

      // Use the centralized diagnostic formatting
      const diagnosticSummary =
        DiagnosticTrackingService.formatDiagnosticsSummary(attachment.files)

      return wrapMessagesInSystemReminder([
        createUserMessage({
          content: `<new-diagnostics>The following new diagnostic issues were detected:\n\n${diagnosticSummary}</new-diagnostics>`,
          isMeta: true,
        }),
      ])
    }
    case 'plan_mode': {
      return getPlanModeInstructions(attachment)
    }
    case 'plan_mode_reentry':
    case 'plan_mode_exit':
      return getAttachmentReminderMessages(attachment)
    case 'auto_mode': {
      return getAutoModeInstructions(attachment)
    }
    case 'auto_mode_exit':
    case 'critical_system_reminder':
      return getAttachmentReminderMessages(attachment)
    case 'mcp_resource': {
      // Format the resource content similar to how file attachments work
      const content = attachment.content
      if (!content || !content.contents || content.contents.length === 0) {
        return wrapMessagesInSystemReminder([
          createUserMessage({
            content: `<mcp-resource server="${attachment.server}" uri="${attachment.uri}">(No content)</mcp-resource>`,
            isMeta: true,
          }),
        ])
      }

      // Transform each content item using the MCP transform function
      const transformedBlocks: ContentBlockParam[] = []

      // Handle the resource contents - only process text content
      for (const item of content.contents) {
        if (item && typeof item === 'object') {
          if ('text' in item && typeof item.text === 'string') {
            transformedBlocks.push(
              {
                type: 'text',
                text: 'Full contents of resource:',
              },
              {
                type: 'text',
                text: item.text,
              },
              {
                type: 'text',
                text: 'Do NOT read this resource again unless you think it may have changed, since you already have the full contents.',
              },
            )
          } else if ('blob' in item) {
            // Skip binary content including images
            const mimeType =
              'mimeType' in item
                ? String(item.mimeType)
                : 'application/octet-stream'
            transformedBlocks.push({
              type: 'text',
              text: `[Binary content: ${mimeType}]`,
            })
          }
        }
      }

      // If we have any content blocks, return them as a message
      if (transformedBlocks.length > 0) {
        return wrapMessagesInSystemReminder([
          createUserMessage({
            content: transformedBlocks,
            isMeta: true,
          }),
        ])
      } else {
        logMCPDebug(
          attachment.server,
          `No displayable content found in MCP resource ${attachment.uri}.`,
        )
        // Fallback if no content could be transformed
        return wrapMessagesInSystemReminder([
          createUserMessage({
            content: `<mcp-resource server="${attachment.server}" uri="${attachment.uri}">(No displayable content)</mcp-resource>`,
            isMeta: true,
          }),
        ])
      }
    }
    case 'agent_mention':
    case 'task_status':
      return getAttachmentReminderMessages(attachment)
    case 'async_hook_response': {
      const response = attachment.response
      const messages: UserMessage[] = []

      // Handle systemMessage
      if (response.systemMessage) {
        messages.push(
          createUserMessage({
            content: response.systemMessage,
            isMeta: true,
          }),
        )
      }

      // Handle additionalContext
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
    // Note: 'teammate_mailbox' and 'team_context' are handled BEFORE switch
    // to avoid case label strings leaking into compiled output
    case 'token_usage':
    case 'budget_usd':
    case 'output_token_usage':
    case 'hook_blocking_error':
    case 'hook_success':
    case 'hook_additional_context':
    case 'hook_stopped_continuation':
    case 'compaction_reminder':
      return getAttachmentReminderMessages(attachment)
    case 'context_efficiency': {
      if (feature('HISTORY_SNIP')) {
        const { SNIP_NUDGE_TEXT } =
          // eslint-disable-next-line @typescript-eslint/no-require-imports
          require('../services/compact/snipCompact.js') as typeof import('../services/compact/snipCompact.js')
        return wrapMessagesInSystemReminder([
          createUserMessage({
            content: SNIP_NUDGE_TEXT,
            isMeta: true,
          }),
        ])
      }
      return []
    }
    case 'date_change':
    case 'ultrathink_effort':
    case 'deferred_tools_delta':
    case 'agent_listing_delta':
    case 'mcp_instructions_delta':
      return getAttachmentReminderMessages(attachment)
    case 'companion_intro': {
      return wrapMessagesInSystemReminder([
        createUserMessage({
          content: companionIntroText(attachment.name, attachment.species),
          isMeta: true,
        }),
      ])
    }
    case 'verify_plan_reminder': {
      // Dead code elimination: CLAUDE_CODE_VERIFY_PLAN='false' in external builds, so === 'true' check allows Bun to eliminate the string
      /* eslint-disable-next-line custom-rules/no-process-env-top-level */
      const toolName =
        process.env.CLAUDE_CODE_VERIFY_PLAN === 'true'
          ? 'VerifyPlanExecution'
          : ''
      const content = `You have completed implementing the plan. Please call the "${toolName}" tool directly (NOT the ${AGENT_TOOL_NAME} tool or an agent) to verify that all plan items were completed correctly.`
      return wrapMessagesInSystemReminder([
        createUserMessage({ content, isMeta: true }),
      ])
    }
    case 'already_read_file':
    case 'command_permissions':
    case 'edited_image_file':
    case 'hook_cancelled':
    case 'hook_error_during_execution':
    case 'hook_non_blocking_error':
    case 'hook_system_message':
    case 'structured_output':
    case 'hook_permission_decision':
      return getAttachmentReminderMessages(attachment)
  }

  // Handle legacy attachments that were removed
  // IMPORTANT: if you remove an attachment type from normalizeAttachmentForAPI, make sure
  // to add it here to avoid errors from old --resume'd sessions that might still have
  // these attachment types.
  const LEGACY_ATTACHMENT_TYPES = [
    'autocheckpointing',
    'background_task_status',
    'todo',
    'task_progress', // removed in PR #19337
    'ultramemory', // removed in PR #23596
  ]
  if (LEGACY_ATTACHMENT_TYPES.includes((attachment as { type: string }).type)) {
    return []
  }

  logAntError(
    'normalizeAttachmentForAPI',
    new Error(
      `Unknown attachment type: ${(attachment as { type: string }).type}`,
    ),
  )
  return []
}

export function shouldShowUserMessage(
  message: NormalizedMessage,
  isTranscriptMode: boolean,
): boolean {
  if (message.type !== 'user') return true
  if (message.isMeta) {
    // Channel messages stay isMeta (for snip-tag/turn-boundary/brief-mode
    // semantics) but render in the default transcript — the keyboard user
    // should see what arrived. The <channel> tag in UserTextMessage handles
    // the actual rendering.
    if (
      (feature('KAIROS') || feature('KAIROS_CHANNELS')) &&
      message.origin?.kind === 'channel'
    )
      return true
    return false
  }
  if (message.isVisibleInTranscriptOnly && !isTranscriptMode) return false
  return true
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
