import type { ChildProcessWithoutNullStreams } from 'child_process'
import {
  wrapSpawn,
  type ShellCommand,
} from '../../utils/ShellCommand.js'
import { TaskOutput } from '../../utils/task/TaskOutput.js'

/** Wrap a spawned hook process with timeout, cancellation, and output ownership. */
export function createHookShellCommand(
  child: ChildProcessWithoutNullStreams,
  signal: AbortSignal,
  timeoutMs: number,
): ShellCommand {
  return wrapSpawn(
    child,
    signal,
    timeoutMs,
    new TaskOutput(`hook_${child.pid}`, null),
  )
}
