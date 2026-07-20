import { randomUUID } from 'crypto'
import {
  createRunHooksInRepl,
} from '../application/hooks/runHooksInRepl.js'
import type { AggregatedHookResult } from '../application/hooks/aggregateHookResults.js'
import type { AgentHookExecutor } from '../application/ports/agentHook.js'
import type {
  HookEvent,
  HookInput,
} from '../entrypoints/agentSdkTypes.js'
import type { AppState } from '../state/AppStateStore.js'
import type { ToolUseContext, Tools } from '../Tool.js'
import type { PromptRequest, PromptResponse } from '../types/hooks.js'
import type { Message } from '../types/message.js'
import {
  logEvent,
  type AnalyticsMetadata_I_VERIFIED_THIS_IS_NOT_CODE_OR_FILEPATHS,
} from '../services/analytics/index.js'
import { logForDebugging } from '../utils/debug.js'
import { isEnvTruthy } from '../utils/envUtils.js'
import { getHookDisplayText } from '../utils/hooks/hooksSettings.js'
import {
  shouldAllowManagedHooksOnly,
  shouldDisableAllHooksIncludingManaged,
} from '../utils/hooks/hooksConfigSnapshot.js'
import { jsonStringify } from '../utils/slowOperations.js'
import { logOTelEvent } from '../utils/telemetry/events.js'
import {
  endHookSpan,
  isBetaTracingEnabled,
  startHookSpan,
} from '../utils/telemetry/sessionTracing.js'
import { aggregateMatchedHookResults } from './hookResultAggregation.js'
import {
  getMatchingHooks,
  type MatchedHook,
} from './hookMatching.js'
import { summarizeHookRunTelemetry } from './hookRunTelemetry.js'
import { createReplHookResultStreams } from './replHookExecution.js'
import {
  addToTurnHookDuration,
  getSessionId,
  getStatsStore,
} from './state.js'
import { shouldSkipHookDueToTrust } from './hookTrust.js'

type BoundPrompt = (request: PromptRequest) => Promise<PromptResponse>
type ReplHookRuntime = {
  toolUseContext?: ToolUseContext
  messages?: Message[]
  forceSyncExecution?: boolean
  agentHookExecutor: AgentHookExecutor<ToolUseContext>
}
type InternalCallbackContext =
  | {
      getAppState: ToolUseContext['getAppState']
      updateAttributionState: ToolUseContext['updateAttributionState']
    }
  | undefined
type HookTrace = ReturnType<typeof startHookSpan>

const runHooksInRepl = createRunHooksInRepl<
  AppState,
  HookInput,
  Tools,
  MatchedHook,
  ReplHookRuntime,
  InternalCallbackContext,
  BoundPrompt,
  AggregatedHookResult,
  HookTrace
>({
  areAllHooksDisabled: shouldDisableAllHooksIncludingManaged,
  isSimpleMode: () => isEnvTruthy(process.env.CLAUDE_CODE_SIMPLE),
  shouldSkipDueToTrust: shouldSkipHookDueToTrust,
  getMainSessionId: getSessionId,
  getMatchingHooks({ context, sessionId, hookEvent, hookInput, tools }) {
    return getMatchingHooks(
      context,
      sessionId,
      hookEvent,
      hookInput,
      tools,
    )
  },
  summarizeTelemetry: summarizeHookRunTelemetry,
  recordRunTelemetry(hookName, telemetry) {
    logEvent('tengu_run_hook', {
      hookName:
        hookName as AnalyticsMetadata_I_VERIFIED_THIS_IS_NOT_CODE_OR_FILEPATHS,
      numCommands: telemetry.userHookCount,
      hookTypeCounts: jsonStringify(
        telemetry.hookTypeCounts,
      ) as AnalyticsMetadata_I_VERIFIED_THIS_IS_NOT_CODE_OR_FILEPATHS,
      ...(telemetry.pluginHookCounts && {
        pluginHookCounts: jsonStringify(
          telemetry.pluginHookCounts,
        ) as AnalyticsMetadata_I_VERIFIED_THIS_IS_NOT_CODE_OR_FILEPATHS,
      }),
    })
  },
  createInternalContext(runtime) {
    return runtime.toolUseContext
      ? {
          getAppState: runtime.toolUseContext.getAppState,
          updateAttributionState:
            runtime.toolUseContext.updateAttributionState,
        }
      : undefined
  },
  async executeInternalHook({
    entry: { hook },
    hookIndex,
    hookInput,
    toolUseID,
    signal,
    internalContext,
  }) {
    if (hook.type !== 'callback') return
    await hook.callback(
      hookInput,
      toolUseID,
      signal,
      hookIndex,
      internalContext,
    )
  },
  beginTracing({ entries, hookEvent, hookName }) {
    const hookDefinitionsJson = isBetaTracingEnabled()
      ? jsonStringify(getHookDefinitionsForTelemetry(entries))
      : '[]'
    if (isBetaTracingEnabled()) {
      void logOTelEvent('hook_execution_start', {
        hook_event: hookEvent,
        hook_name: hookName,
        num_hooks: String(entries.length),
        managed_only: String(shouldAllowManagedHooksOnly()),
        hook_definitions: hookDefinitionsJson,
        hook_source: shouldAllowManagedHooksOnly()
          ? 'policySettings'
          : 'merged',
      })
    }
    return startHookSpan(
      hookEvent,
      hookName,
      entries.length,
      hookDefinitionsJson,
    )
  },
  createProgressResult({ entry: { hook }, hookEvent, hookName, toolUseID }) {
    return {
      message: {
        type: 'progress',
        data: {
          type: 'hook_progress',
          hookEvent,
          hookName,
          command: getHookDisplayText(hook),
          ...(hook.type === 'prompt' && { promptText: hook.prompt }),
          ...('statusMessage' in hook &&
            hook.statusMessage != null && {
              statusMessage: hook.statusMessage,
            }),
        },
        parentToolUseID: toolUseID,
        toolUseID,
        timestamp: new Date().toISOString(),
        uuid: randomUUID(),
      },
    } as AggregatedHookResult
  },
  runMatchedHooks({
    entries,
    context,
    hookInput,
    hookEvent,
    hookName,
    toolUseID,
    matchQuery,
    signal,
    timeoutMs,
    boundRequestPrompt,
    runtime,
  }) {
    const resultStreams = createReplHookResultStreams({
      matchingHooks: entries,
      hookInput,
      toolUseID,
      hookEvent,
      hookName,
      signal,
      timeoutMs,
      toolUseContext: runtime.toolUseContext,
      messages: runtime.messages,
      forceSyncExecution: runtime.forceSyncExecution,
      requestPrompt: boundRequestPrompt,
      agentHookExecutor: runtime.agentHookExecutor,
    })
    return aggregateMatchedHookResults({
      resultStreams,
      appState: context,
      matchingHooks: entries,
      hookEvent,
      hookName,
      toolUseID,
      matchQuery,
    })
  },
  recordBatchCompletion({
    hookName,
    numCommands,
    outcomes,
    totalDurationMs,
  }) {
    getStatsStore()?.observe('hook_duration_ms', totalDurationMs)
    addToTurnHookDuration(totalDurationMs)
    logEvent('tengu_repl_hook_finished', {
      hookName:
        hookName as AnalyticsMetadata_I_VERIFIED_THIS_IS_NOT_CODE_OR_FILEPATHS,
      numCommands,
      numSuccess: outcomes.success,
      numBlocking: outcomes.blocking,
      numNonBlockingError: outcomes.non_blocking_error,
      numCancelled: outcomes.cancelled,
      totalDurationMs,
    })
  },
  completeTracing({ trace, entries, hookEvent, hookName, outcomes }) {
    if (isBetaTracingEnabled()) {
      const hookDefinitionsComplete =
        getHookDefinitionsForTelemetry(entries)
      void logOTelEvent('hook_execution_complete', {
        hook_event: hookEvent,
        hook_name: hookName,
        num_hooks: String(entries.length),
        num_success: String(outcomes.success),
        num_blocking: String(outcomes.blocking),
        num_non_blocking_error: String(outcomes.non_blocking_error),
        num_cancelled: String(outcomes.cancelled),
        managed_only: String(shouldAllowManagedHooksOnly()),
        hook_definitions: jsonStringify(hookDefinitionsComplete),
        hook_source: shouldAllowManagedHooksOnly()
          ? 'policySettings'
          : 'merged',
      })
    }
    endHookSpan(trace, {
      numSuccess: outcomes.success,
      numBlocking: outcomes.blocking,
      numNonBlockingError: outcomes.non_blocking_error,
      numCancelled: outcomes.cancelled,
    })
  },
  log: logForDebugging,
  now: Date.now,
})

export type ExecuteHooksInReplInput = {
  hookInput: HookInput
  toolUseID: string
  matchQuery?: string
  signal?: AbortSignal
  timeoutMs: number
  toolUseContext?: ToolUseContext
  messages?: Message[]
  forceSyncExecution?: boolean
  requestPrompt?: (
    sourceName: string,
    toolInputSummary?: string | null,
  ) => BoundPrompt
  toolInputSummary?: string | null
  agentHookExecutor: AgentHookExecutor<ToolUseContext>
}

/** Execute one REPL Hook batch through the production composition. */
export function executeHooksInRepl({
  hookInput,
  toolUseID,
  matchQuery,
  signal,
  timeoutMs,
  toolUseContext,
  messages,
  forceSyncExecution,
  requestPrompt,
  toolInputSummary,
  agentHookExecutor,
}: ExecuteHooksInReplInput): AsyncGenerator<AggregatedHookResult> {
  return runHooksInRepl({
    getContext: toolUseContext
      ? () => toolUseContext.getAppState()
      : undefined,
    getSessionId: toolUseContext
      ? () => toolUseContext.agentId
      : undefined,
    getTools: toolUseContext
      ? () => toolUseContext.options?.tools
      : undefined,
    runtime: {
      toolUseContext,
      messages,
      forceSyncExecution,
      agentHookExecutor,
    },
    hookInput,
    toolUseID,
    matchQuery,
    signal,
    timeoutMs,
    requestPrompt,
    toolInputSummary,
  })
}

function getHookDefinitionsForTelemetry(
  matchedHooks: MatchedHook[],
): Array<{ type: string; command?: string; prompt?: string; name?: string }> {
  return matchedHooks.map(({ hook }) => {
    if (hook.type === 'command') {
      return { type: 'command', command: hook.command }
    } else if (hook.type === 'prompt') {
      return { type: 'prompt', prompt: hook.prompt }
    } else if (hook.type === 'http') {
      return { type: 'http', command: hook.url }
    } else if (hook.type === 'function') {
      return { type: 'function', name: 'function' }
    } else if (hook.type === 'callback') {
      return { type: 'callback', name: 'callback' }
    }
    return { type: 'unknown' }
  })
}
