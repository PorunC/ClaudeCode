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

/** Read the current in-memory output owned by a hook shell command. */
export async function readHookShellCommandOutput(
  command: ShellCommand,
): Promise<{ stdout: string; stderr: string }> {
  return {
    stdout: await command.taskOutput.getStdout(),
    stderr: command.taskOutput.getStderr(),
  }
}

/** Read hook output after pending stream handlers have drained. */
export async function readSettledHookShellCommandOutput(
  command: ShellCommand,
): Promise<{ stdout: string; stderr: string }> {
  await new Promise(resolve => setImmediate(resolve))
  return readHookShellCommandOutput(command)
}
