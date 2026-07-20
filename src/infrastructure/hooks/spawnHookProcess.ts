import {
  spawn,
  type ChildProcessWithoutNullStreams,
} from 'child_process'
import type { HookProcessSpawnOptions } from '../../application/hooks/launchHookProcess.js'

/** Execute the process spawn specified by the hook launch use case. */
export function spawnHookProcess(
  executable: string,
  args: string[],
  options: HookProcessSpawnOptions,
): ChildProcessWithoutNullStreams {
  return spawn(executable, args, options) as ChildProcessWithoutNullStreams
}
