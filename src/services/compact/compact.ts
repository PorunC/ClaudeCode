import type { ToolUseContext } from '../../Tool.js'
import type { Message, PartialCompactDirection } from '../../types/message.js'
import type { CacheSafeParams } from '../../utils/forkedAgent.js'
import {
  compactConversation as compactConversationCore,
  createPostCompactFileAttachments as createPostCompactFileAttachmentsCore,
  partialCompactConversation as partialCompactConversationCore,
  type CompactAttachmentServices,
  type CompactForkRunner,
  type CompactionResult,
  type RecompactionInfo,
} from './compactCore.js'

export {
  annotateBoundaryWithPreservedSegment,
  buildPostCompactMessages,
  createAsyncAgentAttachmentsIfNeeded,
  createCompactCanUseTool,
  createPlanAttachmentIfNeeded,
  createPlanModeAttachmentIfNeeded,
  createSkillAttachmentIfNeeded,
  ERROR_MESSAGE_INCOMPLETE_RESPONSE,
  ERROR_MESSAGE_NOT_ENOUGH_MESSAGES,
  ERROR_MESSAGE_PROMPT_TOO_LONG,
  ERROR_MESSAGE_USER_ABORT,
  mergeHookInstructions,
  POST_COMPACT_MAX_FILES_TO_RESTORE,
  POST_COMPACT_MAX_TOKENS_PER_FILE,
  POST_COMPACT_MAX_TOKENS_PER_SKILL,
  POST_COMPACT_SKILLS_TOKEN_BUDGET,
  POST_COMPACT_TOKEN_BUDGET,
  stripImagesFromMessages,
  stripReinjectedAttachments,
  truncateHeadForPTLRetry,
  type CompactAttachmentServices,
  type CompactForkRunner,
  type CompactionResult,
  type RecompactionInfo,
} from './compactCore.js'

const compatibilityCompactForkRunner: CompactForkRunner = async params => {
  const { runForkedAgent } = await import('../../utils/forkedAgent.js')
  return runForkedAgent(params)
}

async function loadCompatibilityCompactAttachmentServices(): Promise<
  CompactAttachmentServices
> {
  return import('../../utils/attachments.js')
}

const compatibilityGenerateFileAttachment: CompactAttachmentServices['generateFileAttachment'] =
  async (...args) => {
    const attachments = await loadCompatibilityCompactAttachmentServices()
    return attachments.generateFileAttachment(...args)
  }

/** Preserve the historical compact entrypoint while composition migrates. */
export async function compactConversation(
  messages: Message[],
  context: ToolUseContext,
  cacheSafeParams: CacheSafeParams,
  suppressFollowUpQuestions: boolean,
  customInstructions?: string,
  isAutoCompact: boolean = false,
  recompactionInfo?: RecompactionInfo,
  runCompactFork: CompactForkRunner = compatibilityCompactForkRunner,
  attachmentServices?: CompactAttachmentServices,
): Promise<CompactionResult> {
  return compactConversationCore(
    messages,
    context,
    cacheSafeParams,
    suppressFollowUpQuestions,
    customInstructions,
    isAutoCompact,
    recompactionInfo,
    runCompactFork,
    attachmentServices ?? loadCompatibilityCompactAttachmentServices,
  )
}

/** Preserve partial compact defaults for callers of the restored path. */
export async function partialCompactConversation(
  allMessages: Message[],
  pivotIndex: number,
  context: ToolUseContext,
  cacheSafeParams: CacheSafeParams,
  userFeedback?: string,
  direction: PartialCompactDirection = 'from',
  runCompactFork: CompactForkRunner = compatibilityCompactForkRunner,
  attachmentServices?: CompactAttachmentServices,
): Promise<CompactionResult> {
  return partialCompactConversationCore(
    allMessages,
    pivotIndex,
    context,
    cacheSafeParams,
    userFeedback,
    direction,
    runCompactFork,
    attachmentServices ?? loadCompatibilityCompactAttachmentServices,
  )
}

/** Preserve the default attachment generator on the compatibility surface. */
export async function createPostCompactFileAttachments(
  readFileState: Record<string, { content: string; timestamp: number }>,
  toolUseContext: ToolUseContext,
  maxFiles: number,
  preservedMessages: Message[] = [],
  generateFileAttachment: CompactAttachmentServices['generateFileAttachment'] =
    compatibilityGenerateFileAttachment,
) {
  return createPostCompactFileAttachmentsCore(
    readFileState,
    toolUseContext,
    maxFiles,
    preservedMessages,
    generateFileAttachment,
  )
}
