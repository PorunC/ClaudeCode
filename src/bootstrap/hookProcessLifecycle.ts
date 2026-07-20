import type { ChildProcessWithoutNullStreams } from 'child_process'
import { createHookProcessLifecycleRunner } from '../application/hooks/runHookProcessLifecycle.js'
import { createHookShellCommand } from '../infrastructure/hooks/hookShellCommand.js'
import { logForDebugging } from '../utils/debug.js'
import { logForDiagnosticsNoPII } from '../utils/diagLogs.js'
import { errorMessage, getErrnoCode } from '../utils/errors.js'
import { startHookProgressInterval } from '../utils/hooks/hookEvents.js'

export function composeHookShellCommand(
  child: ChildProcessWithoutNullStreams,
  signal: AbortSignal,
  timeoutMs: number,
) {
  return createHookShellCommand(child, signal, timeoutMs)
}

export const runHookProcessLifecycle = createHookProcessLifecycleRunner({
  startProgress: startHookProgressInterval,
  emitDiagnostic(name, data) {
    logForDiagnosticsNoPII('info', name, data)
  },
  log: logForDebugging,
  getErrorCode: getErrnoCode,
  getErrorMessage: errorMessage,
  now: Date.now,
})
