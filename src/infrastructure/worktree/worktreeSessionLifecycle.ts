import {
  worktreeSessionState,
  type WorktreeSessionState,
} from '../../application/worktree/worktreeSessionState.js'
import { saveCurrentProjectConfig } from '../../utils/config.js'
import { logForDebugging } from '../../utils/debug.js'
import { execFileNoThrowWithCwd } from '../../utils/execFileNoThrow.js'
import { gitExe } from '../../utils/git.js'
import { sleep } from '../../utils/sleep.js'

type CommandResult = {
  code: number
  stderr: string
}

type LogOptions = {
  level: 'warn' | 'error'
}

export type WorktreeSessionLifecycleSystem = {
  changeDirectory(cwd: string): void
  clearPersistedSession(): void
  executeGit(args: string[], cwd: string): Promise<CommandResult>
  wait(milliseconds: number): Promise<void>
  report(message: string, options?: LogOptions): void
}

export type WorktreeRemoveHook = (worktreePath: string) => Promise<boolean>

const productionSystem: WorktreeSessionLifecycleSystem = {
  changeDirectory: cwd => process.chdir(cwd),
  clearPersistedSession: () => {
    saveCurrentProjectConfig(current => ({
      ...current,
      activeWorktreeSession: undefined,
    }))
  },
  executeGit: (args, cwd) =>
    execFileNoThrowWithCwd(gitExe(), args, { cwd }),
  wait: sleep,
  report: logForDebugging,
}

/** Leave the active session while preserving its worktree and branch. */
export async function keepWorktree(
  sessionState: WorktreeSessionState = worktreeSessionState,
  system: WorktreeSessionLifecycleSystem = productionSystem,
): Promise<void> {
  const currentSession = sessionState.getCurrent()
  if (!currentSession) return

  try {
    const { worktreePath, originalCwd, worktreeBranch } = currentSession
    system.changeDirectory(originalCwd)
    sessionState.setCurrent(null)
    system.clearPersistedSession()

    system.report(
      `Linked worktree preserved at: ${worktreePath}${worktreeBranch ? ` on branch: ${worktreeBranch}` : ''}`,
    )
    system.report(
      `You can continue working there by running: cd ${worktreePath}`,
    )
  } catch (error) {
    system.report(`Error keeping worktree: ${error}`, { level: 'error' })
  }
}

/** Leave the active session and remove its hook- or Git-backed worktree. */
export async function removeWorktreeSession(
  removeHook: WorktreeRemoveHook,
  sessionState: WorktreeSessionState = worktreeSessionState,
  system: WorktreeSessionLifecycleSystem = productionSystem,
): Promise<void> {
  const currentSession = sessionState.getCurrent()
  if (!currentSession) return

  try {
    const { worktreePath, originalCwd, worktreeBranch, hookBased } =
      currentSession
    system.changeDirectory(originalCwd)

    if (hookBased) {
      const hookRan = await removeHook(worktreePath)
      if (hookRan) {
        system.report(`Removed hook-based worktree at: ${worktreePath}`)
      } else {
        system.report(
          `No WorktreeRemove hook configured, hook-based worktree left at: ${worktreePath}`,
          { level: 'warn' },
        )
      }
    } else {
      const { code, stderr } = await system.executeGit(
        ['worktree', 'remove', '--force', worktreePath],
        originalCwd,
      )
      if (code !== 0) {
        system.report(`Failed to remove linked worktree: ${stderr}`, {
          level: 'error',
        })
      } else {
        system.report(`Removed linked worktree at: ${worktreePath}`)
      }
    }

    sessionState.setCurrent(null)
    system.clearPersistedSession()

    if (!hookBased && worktreeBranch) {
      await system.wait(100)
      const { code, stderr } = await system.executeGit(
        ['branch', '-D', worktreeBranch],
        originalCwd,
      )
      if (code !== 0) {
        system.report(`Could not delete worktree branch: ${stderr}`, {
          level: 'error',
        })
      } else {
        system.report(`Deleted worktree branch: ${worktreeBranch}`)
      }
    }

    system.report('Linked worktree cleaned up completely')
  } catch (error) {
    system.report(`Error cleaning up worktree: ${error}`, { level: 'error' })
  }
}
