import type {
  PromptCacheBreakTelemetry,
  PromptCacheBreakTracker,
  PromptCacheStateSnapshot,
} from '../../domain/telemetry/promptCacheBreak.js'

export type PromptCacheMessage = {
  type: string
  timestamp: string
}

export type PromptCacheResponse = {
  querySource: string
  cacheReadTokens: number
  cacheCreationTokens: number
  messages: PromptCacheMessage[]
  agentId?: string
  requestId?: string | null
}

export type PromptCacheBreakDetectionDependencies = {
  tracker: PromptCacheBreakTracker
  nowMs(): number
  recordBreak(metadata: PromptCacheBreakTelemetry): void
  writeDiff(
    previousContent: string,
    currentContent: string,
  ): Promise<string | undefined>
  logDebug(message: string, options?: { level: 'warn' }): void
  logError(error: unknown): void
}

/** Coordinate cache-break state with telemetry, diff, and debug ports. */
export function createPromptCacheBreakDetection(
  dependencies: PromptCacheBreakDetectionDependencies,
) {
  function recordPromptState(snapshot: PromptCacheStateSnapshot): void {
    try {
      dependencies.tracker.recordPromptState(snapshot)
    } catch (error: unknown) {
      dependencies.logError(error)
    }
  }

  async function checkResponseForCacheBreak(
    response: PromptCacheResponse,
  ): Promise<void> {
    try {
      const outcome = dependencies.tracker.checkResponseForCacheBreak({
        querySource: response.querySource,
        cacheReadTokens: response.cacheReadTokens,
        cacheCreationTokens: response.cacheCreationTokens,
        getTimeSinceLastAssistantMsg() {
          const lastAssistantMessage = response.messages.findLast(
            message => message.type === 'assistant',
          )
          return lastAssistantMessage
            ? dependencies.nowMs() -
                new Date(lastAssistantMessage.timestamp).getTime()
            : null
        },
        agentId: response.agentId,
        requestId: response.requestId,
      })

      if (outcome.type === 'none') return
      if (outcome.type === 'expected_deletion') {
        dependencies.logDebug(
          `[PROMPT CACHE] cache deletion applied, cache read: ${outcome.previousCacheReadTokens} → ${outcome.cacheReadTokens} (expected drop)`,
        )
        outcome.complete()
        return
      }

      dependencies.recordBreak(outcome.telemetry)
      let diffPath: string | undefined
      if (
        outcome.buildPreviousContent &&
        outcome.buildCurrentContent
      ) {
        diffPath = await dependencies.writeDiff(
          outcome.buildPreviousContent(),
          outcome.buildCurrentContent(),
        )
      }
      const diffSuffix = diffPath ? `, diff: ${diffPath}` : ''
      dependencies.logDebug(
        `[PROMPT CACHE BREAK] ${outcome.reason} [source=${response.querySource}, call #${outcome.callNumber}, cache read: ${outcome.previousCacheReadTokens} → ${outcome.cacheReadTokens}, creation: ${outcome.cacheCreationTokens}${diffSuffix}]`,
        { level: 'warn' },
      )
      outcome.complete()
    } catch (error: unknown) {
      dependencies.logError(error)
    }
  }

  return {
    recordPromptState,
    checkResponseForCacheBreak,
    notifyCacheDeletion: dependencies.tracker.notifyCacheDeletion,
    notifyCompaction: dependencies.tracker.notifyCompaction,
    cleanupAgentTracking: dependencies.tracker.cleanupAgentTracking,
    resetPromptCacheBreakDetection:
      dependencies.tracker.resetPromptCacheBreakDetection,
  }
}

export type PromptCacheBreakDetection = ReturnType<
  typeof createPromptCacheBreakDetection
>
