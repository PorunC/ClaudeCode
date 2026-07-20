import { randomUUID } from 'crypto'
import { createHookHelperCommands } from '../application/hooks/runHookHelperCommands.js'
import type { HookHelperCommandRuntime } from '../application/ports/hookHelperCommands.js'
import type { FileSuggestionCommandInput } from '../types/fileSuggestion.js'
import type { StatusLineCommandInput } from '../types/statusLine.js'
import { logForDebugging } from '../utils/debug.js'
import {
  shouldAllowManagedHooksOnly,
  shouldDisableAllHooksIncludingManaged,
} from '../utils/hooks/hooksConfigSnapshot.js'
import {
  getSettings_DEPRECATED,
  getSettingsForSource,
} from '../utils/settings/settings.js'
import type { SettingsJson } from '../utils/settings/types.js'
import { jsonStringify } from '../utils/slowOperations.js'
import { executeCommandHook } from './executeCommandHook.js'
import { createBaseHookInput } from './baseHookInput.js'
import { shouldSkipHookDueToTrust } from './hookTrust.js'

type StatusLineCommand = NonNullable<SettingsJson['statusLine']>
type FileSuggestionCommand = NonNullable<SettingsJson['fileSuggestion']>
type HelperCommand = StatusLineCommand | FileSuggestionCommand

function getConfiguredStatusLine(): StatusLineCommand | undefined {
  const statusLine = shouldAllowManagedHooksOnly()
    ? getSettingsForSource('policySettings')?.statusLine
    : getSettings_DEPRECATED()?.statusLine
  return statusLine?.type === 'command' ? statusLine : undefined
}

function getConfiguredFileSuggestion(): FileSuggestionCommand | undefined {
  const fileSuggestion = shouldAllowManagedHooksOnly()
    ? getSettingsForSource('policySettings')?.fileSuggestion
    : getSettings_DEPRECATED()?.fileSuggestion
  if (!fileSuggestion || fileSuggestion.type !== 'command') return undefined
  return { type: 'command', command: fileSuggestion.command }
}

const { runStatusLineCommand, runFileSuggestionCommand } =
  createHookHelperCommands<HelperCommand>({
    areAllHooksDisabled: shouldDisableAllHooksIncludingManaged,
    shouldSkipDueToTrust: shouldSkipHookDueToTrust,
    getStatusLineCommand: getConfiguredStatusLine,
    getFileSuggestionCommand: getConfiguredFileSuggestion,
    createTimeoutSignal: AbortSignal.timeout,
    serializeInput: input => jsonStringify(input),
    createId: randomUUID,
    executeCommand({
      command,
      hookEvent,
      hookName,
      jsonInput,
      signal,
      hookId,
    }) {
      return executeCommandHook(
        command,
        hookEvent,
        hookName,
        jsonInput,
        signal,
        hookId,
      )
    },
    log: logForDebugging,
  })

/** Execute the configured StatusLine helper with production dependencies. */
export function executeStatusLineCommand(
  statusLineInput: StatusLineCommandInput,
  signal?: AbortSignal,
  timeoutMs: number = 5000,
  logResult: boolean = false,
): Promise<string | undefined> {
  return runStatusLineCommand({
    input: statusLineInput,
    signal,
    timeoutMs,
    logResult,
  })
}

/** Execute the configured FileSuggestion helper with production dependencies. */
export function executeFileSuggestionCommand(
  fileSuggestionInput: FileSuggestionCommandInput,
  signal?: AbortSignal,
  timeoutMs: number = 5000,
): Promise<string[]> {
  return runFileSuggestionCommand({
    input: fileSuggestionInput,
    signal,
    timeoutMs,
  })
}

/** Production helper-command runtime injected into the interactive UI. */
export const hookHelperCommandRuntime: HookHelperCommandRuntime = Object.freeze({
  createBaseHookInput,
  executeStatusLineCommand,
  executeFileSuggestionCommand,
})
