import { randomUUID } from 'crypto'
import {
  createRunHooksOutsideRepl,
  type ExecuteOutsideReplHookInput,
  type HookOutsideReplResult,
  type RunHooksOutsideReplInput,
} from '../application/hooks/runHooksOutsideRepl.js'
import { DEFAULT_HOOK_EXECUTION_TIMEOUT_MS } from '../application/hooks/prepareHookCommandExecution.js'
import type { HookInput } from '../entrypoints/agentSdkTypes.js'
import type { AppState } from '../state/AppStateStore.js'
import {
  logEvent,
  type AnalyticsMetadata_I_VERIFIED_THIS_IS_NOT_CODE_OR_FILEPATHS,
} from '../services/analytics/index.js'
import { createCombinedAbortSignal } from '../utils/combinedAbortSignal.js'
import { logForDebugging } from '../utils/debug.js'
import { isEnvTruthy } from '../utils/envUtils.js'
import { logError } from '../utils/log.js'
import { execHttpHook } from '../utils/hooks/execHttpHook.js'
import {
  shouldDisableAllHooksIncludingManaged,
} from '../utils/hooks/hooksConfigSnapshot.js'
import { jsonStringify } from '../utils/slowOperations.js'
import {
  isAsyncHookJSONOutput,
  isSyncHookJSONOutput,
} from '../types/hooks.js'
import { executeCommandHook } from './executeCommandHook.js'
import {
  getMatchingHooks,
  type MatchedHook,
} from './hookMatching.js'
import { parseHookOutput, parseHttpHookOutput } from './hookOutputParsing.js'
import { summarizeHookRunTelemetry } from './hookRunTelemetry.js'
import { shouldSkipHookDueToTrust } from './hookTrust.js'
import { getSessionId } from './state.js'

type ConcreteHookExecutionInput = ExecuteOutsideReplHookInput<
  HookInput,
  MatchedHook
>

export async function executeOutsideReplHook({
  entry: { hook, pluginRoot, pluginId },
  hookIndex,
  hookInput,
  hookEvent,
  hookName,
  jsonInput,
  signal,
  timeoutMs,
}: ConcreteHookExecutionInput): Promise<HookOutsideReplResult> {
  if (hook.type === 'callback') {
    const callbackTimeoutMs = hook.timeout ? hook.timeout * 1000 : timeoutMs
    const { signal: abortSignal, cleanup } = createCombinedAbortSignal(
      signal,
      { timeoutMs: callbackTimeoutMs },
    )

    try {
      const json = await hook.callback(
        hookInput,
        randomUUID(),
        abortSignal,
        hookIndex,
      )
      cleanup?.()

      if (isAsyncHookJSONOutput(json)) {
        logForDebugging(
          `${hookName} [callback] returned async response, returning empty output`,
        )
        return {
          command: 'callback',
          succeeded: true,
          output: '',
          blocked: false,
        }
      }

      const output =
        hookEvent === 'WorktreeCreate' &&
        isSyncHookJSONOutput(json) &&
        json.hookSpecificOutput?.hookEventName === 'WorktreeCreate'
          ? json.hookSpecificOutput.worktreePath
          : json.systemMessage || ''
      const blocked =
        isSyncHookJSONOutput(json) && json.decision === 'block'

      logForDebugging(`${hookName} [callback] completed successfully`)
      return {
        command: 'callback',
        succeeded: true,
        output,
        blocked,
      }
    } catch (error) {
      cleanup?.()
      const message = error instanceof Error ? error.message : String(error)
      logForDebugging(
        `${hookName} [callback] failed to run: ${message}`,
        { level: 'error' },
      )
      return {
        command: 'callback',
        succeeded: false,
        output: message,
        blocked: false,
      }
    }
  }

  if (hook.type === 'prompt') {
    return {
      command: hook.prompt,
      succeeded: false,
      output: 'Prompt stop hooks are not yet supported outside REPL',
      blocked: false,
    }
  }

  if (hook.type === 'agent') {
    return {
      command: hook.prompt,
      succeeded: false,
      output: 'Agent stop hooks are not yet supported outside REPL',
      blocked: false,
    }
  }

  if (hook.type === 'function') {
    logError(
      new Error(
        `Function hook reached executeHooksOutsideREPL for ${hookEvent}. Function hooks should only be used in REPL context (Stop hooks).`,
      ),
    )
    return {
      command: 'function',
      succeeded: false,
      output: 'Internal error: function hook executed outside REPL context',
      blocked: false,
    }
  }

  if (hook.type === 'http') {
    try {
      const httpResult = await execHttpHook(
        hook,
        hookEvent,
        jsonInput,
        signal,
      )

      if (httpResult.aborted) {
        logForDebugging(`${hookName} [${hook.url}] cancelled`)
        return {
          command: hook.url,
          succeeded: false,
          output: 'Hook cancelled',
          blocked: false,
        }
      }

      if (httpResult.error || !httpResult.ok) {
        const message =
          httpResult.error ||
          `HTTP ${httpResult.statusCode} from ${hook.url}`
        logForDebugging(`${hookName} [${hook.url}] failed: ${message}`, {
          level: 'error',
        })
        return {
          command: hook.url,
          succeeded: false,
          output: message,
          blocked: false,
        }
      }

      const { json, validationError } = parseHttpHookOutput(httpResult.body)
      if (validationError) throw new Error(validationError)
      if (json && !isAsyncHookJSONOutput(json)) {
        logForDebugging(
          `Parsed JSON output from HTTP hook: ${jsonStringify(json)}`,
          { level: 'verbose' },
        )
      }
      const blocked =
        json &&
        !isAsyncHookJSONOutput(json) &&
        isSyncHookJSONOutput(json) &&
        json.decision === 'block'
      const output =
        hookEvent === 'WorktreeCreate'
          ? json &&
            isSyncHookJSONOutput(json) &&
            json.hookSpecificOutput?.hookEventName === 'WorktreeCreate'
            ? json.hookSpecificOutput.worktreePath
            : ''
          : httpResult.body

      return {
        command: hook.url,
        succeeded: true,
        output,
        blocked: !!blocked,
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      logForDebugging(
        `${hookName} [${hook.url}] failed to run: ${message}`,
        { level: 'error' },
      )
      return {
        command: hook.url,
        succeeded: false,
        output: message,
        blocked: false,
      }
    }
  }

  const commandTimeoutMs = hook.timeout ? hook.timeout * 1000 : timeoutMs
  const { signal: abortSignal, cleanup } = createCombinedAbortSignal(signal, {
    timeoutMs: commandTimeoutMs,
  })
  try {
    const result = await executeCommandHook(
      hook,
      hookEvent,
      hookName,
      jsonInput,
      abortSignal,
      randomUUID(),
      hookIndex,
      pluginRoot,
      pluginId,
    )
    cleanup?.()

    if (result.aborted) {
      logForDebugging(`${hookName} [${hook.command}] cancelled`)
      return {
        command: hook.command,
        succeeded: false,
        output: 'Hook cancelled',
        blocked: false,
      }
    }

    logForDebugging(
      `${hookName} [${hook.command}] completed with status ${result.status}`,
    )
    const { json, validationError } = parseHookOutput(result.stdout)
    if (validationError) throw new Error(validationError)
    if (json && !isAsyncHookJSONOutput(json)) {
      logForDebugging(
        `Parsed JSON output from hook: ${jsonStringify(json)}`,
        { level: 'verbose' },
      )
    }

    const jsonBlocked =
      json &&
      !isAsyncHookJSONOutput(json) &&
      isSyncHookJSONOutput(json) &&
      json.decision === 'block'
    const watchPaths =
      json &&
      isSyncHookJSONOutput(json) &&
      json.hookSpecificOutput &&
      'watchPaths' in json.hookSpecificOutput
        ? json.hookSpecificOutput.watchPaths
        : undefined
    const systemMessage =
      json && isSyncHookJSONOutput(json) ? json.systemMessage : undefined

    return {
      command: hook.command,
      succeeded: result.status === 0,
      output:
        result.status === 0 ? result.stdout || '' : result.stderr || '',
      blocked: result.status === 2 || !!jsonBlocked,
      watchPaths,
      systemMessage,
    }
  } catch (error) {
    cleanup?.()
    const message = error instanceof Error ? error.message : String(error)
    logForDebugging(
      `${hookName} [${hook.command}] failed to run: ${message}`,
      { level: 'error' },
    )
    return {
      command: hook.command,
      succeeded: false,
      output: message,
      blocked: false,
    }
  }
}

const runHooksOutsideRepl = createRunHooksOutsideRepl<
  AppState,
  HookInput,
  MatchedHook
>({
  isSimpleMode: () => isEnvTruthy(process.env.CLAUDE_CODE_SIMPLE),
  areAllHooksDisabled: shouldDisableAllHooksIncludingManaged,
  shouldSkipDueToTrust: shouldSkipHookDueToTrust,
  getSessionId,
  getMatchingHooks,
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
  serializeHookInput: jsonStringify,
  reportSerializationError: logError,
  executeHook: executeOutsideReplHook,
  log: logForDebugging,
})

export type ExecuteHooksOutsideReplInput = Omit<
  RunHooksOutsideReplInput<AppState, HookInput>,
  'timeoutMs'
> & {
  timeoutMs?: number
}

/** Execute Hooks without producing REPL progress or attachment messages. */
export function executeHooksOutsideRepl({
  timeoutMs = DEFAULT_HOOK_EXECUTION_TIMEOUT_MS,
  ...input
}: ExecuteHooksOutsideReplInput): Promise<HookOutsideReplResult[]> {
  return runHooksOutsideRepl({ ...input, timeoutMs })
}
