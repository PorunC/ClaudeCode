import type { BetaToolUnion } from '@anthropic-ai/sdk/resources/beta/messages/messages.mjs'
import type { TextBlockParam } from '@anthropic-ai/sdk/resources/index.mjs'
import {
  createPromptCacheBreakDetection,
  type PromptCacheMessage,
} from '../application/telemetry/promptCacheBreakDetection.js'
import {
  CACHE_TTL_1HOUR_MS,
  createPromptCacheBreakTracker,
  type PromptCacheStateSnapshot,
} from '../domain/telemetry/promptCacheBreak.js'
import { recordPromptCacheBreak } from '../infrastructure/telemetry/promptCacheBreakAnalytics.js'
import { writePromptCacheBreakDiff } from '../infrastructure/telemetry/promptCacheBreakDiff.js'
import { hashPromptCacheValue } from '../infrastructure/telemetry/promptCacheHash.js'
import type { QuerySource } from '../constants/querySource.js'
import type { AgentId } from '../types/ids.js'
import type { Message } from '../types/message.js'
import { logForDebugging } from '../utils/debug.js'
import { logError } from '../utils/log.js'
import { getClaudeTempDir } from '../utils/permissions/filesystem.js'
import { jsonStringify } from '../utils/slowOperations.js'

export { CACHE_TTL_1HOUR_MS }

export type PromptStateSnapshot = {
  system: TextBlockParam[]
  toolSchemas: BetaToolUnion[]
  querySource: QuerySource
  model: string
  agentId?: AgentId
  fastMode?: boolean
  globalCacheStrategy?: string
  betas?: readonly string[]
  autoModeActive?: boolean
  isUsingOverage?: boolean
  cachedMCEnabled?: boolean
  effortValue?: string | number
  extraBodyParams?: unknown
}

const tracker = createPromptCacheBreakTracker({
  hashValue: value => hashPromptCacheValue(value, jsonStringify),
  serialize: jsonStringify,
})

const detection = createPromptCacheBreakDetection({
  tracker,
  nowMs: Date.now,
  recordBreak: recordPromptCacheBreak,
  writeDiff: (previousContent, currentContent) =>
    writePromptCacheBreakDiff(
      previousContent,
      currentContent,
      getClaudeTempDir,
    ),
  logDebug: logForDebugging,
  logError,
})

export function recordPromptState(snapshot: PromptStateSnapshot): void {
  detection.recordPromptState(
    snapshot as unknown as PromptCacheStateSnapshot,
  )
}

export function checkResponseForCacheBreak(
  querySource: QuerySource,
  cacheReadTokens: number,
  cacheCreationTokens: number,
  messages: Message[],
  agentId?: AgentId,
  requestId?: string | null,
): Promise<void> {
  return detection.checkResponseForCacheBreak({
    querySource,
    cacheReadTokens,
    cacheCreationTokens,
    messages: messages as unknown as PromptCacheMessage[],
    agentId,
    requestId,
  })
}

export function notifyCacheDeletion(
  querySource: QuerySource,
  agentId?: AgentId,
): void {
  detection.notifyCacheDeletion(querySource, agentId)
}

export function notifyCompaction(
  querySource: QuerySource,
  agentId?: AgentId,
): void {
  detection.notifyCompaction(querySource, agentId)
}

export function cleanupAgentTracking(agentId: AgentId): void {
  detection.cleanupAgentTracking(agentId)
}

export const resetPromptCacheBreakDetection =
  detection.resetPromptCacheBreakDetection
