import { spawnSync } from 'child_process'

export type TmuxClientSystem = {
  spawnSync(
    command: string,
    args: string[],
    options: { stdio: 'ignore' },
  ): unknown
}

const defaultSystem: TmuxClientSystem = {
  spawnSync: (command, args, options) => spawnSync(command, args, options),
}

/** Detach the active tmux client without exposing process I/O to callers. */
export function detachTmuxClient(
  system: TmuxClientSystem = defaultSystem,
): void {
  system.spawnSync('tmux', ['detach-client'], { stdio: 'ignore' })
}
