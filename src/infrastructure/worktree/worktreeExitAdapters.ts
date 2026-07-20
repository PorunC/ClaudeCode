import type {
  WorktreeExitDependencies,
  WorktreeExitSession,
} from '../../application/worktree/exitWorktree.js'
import type { WorktreeHookRuntime } from '../../application/ports/worktreeHooks.js'
import {
  getCurrentWorktreeSession,
  worktreeSessionState,
} from '../../application/worktree/worktreeSessionState.js'
import type { WorktreeChangeSummary } from '../../domain/worktree/worktreeExitPolicy.js'
import { killTmuxSession } from '../session/tmuxClient.js'
import { logEvent } from '../../services/analytics/index.js'
import { setCwd } from '../../utils/cwd.js'
import { logForDebugging } from '../../utils/debug.js'
import { execFileNoThrow } from '../../utils/execFileNoThrow.js'
import { getPlansDirectory } from '../../utils/plans.js'
import { saveWorktreeState } from '../../utils/sessionStorage.js'
import {
  keepWorktree,
  removeWorktreeSession,
} from './worktreeSessionLifecycle.js'

type WorktreeExitEventName =
  | 'tengu_worktree_kept'
  | 'tengu_worktree_removed'

type WorktreeExitEventMetadata = {
  commits: number
  changed_files: number
}

type CommandResult = {
  stdout: string
}

export type WorktreeExitSystem = {
  getCurrentSession(): WorktreeExitSession | null
  execute(command: string, args: string[]): Promise<CommandResult>
  keepWorktree(): Promise<void>
  removeWorktree(): Promise<void>
  terminateTmux(sessionName: string): Promise<unknown>
  changeProcessCwd(cwd: string): void
  setApplicationCwd(cwd: string): void
  clearPersistedWorktree(): void
  clearPlansCache(): void
  logExitEvent(
    eventName: WorktreeExitEventName,
    metadata: WorktreeExitEventMetadata,
  ): void
  reportCleanupFailure(error: unknown): void
}

/** Bind worktree exit I/O to the Hook runtime supplied by composition. */
export function createProductionWorktreeExitSystem(
  hookRuntime: WorktreeHookRuntime,
): WorktreeExitSystem {
  return {
    getCurrentSession: getCurrentWorktreeSession,
    execute: (command, args) => execFileNoThrow(command, args),
    keepWorktree: () => keepWorktree(worktreeSessionState),
    removeWorktree: () =>
      removeWorktreeSession(
        path => hookRuntime.executeWorktreeRemoveHook(path),
        worktreeSessionState,
      ),
    terminateTmux: killTmuxSession,
    changeProcessCwd: cwd => process.chdir(cwd),
    setApplicationCwd: setCwd,
    clearPersistedWorktree: () => saveWorktreeState(null),
    clearPlansCache: () => getPlansDirectory.cache.clear?.(),
    logExitEvent: logEvent,
    reportCleanupFailure: error => {
      logForDebugging(`Failed to clean up worktree: ${error}`, {
        level: 'error',
      })
    },
  }
}

function countChangedFiles(statusOutput: string): number {
  if (!statusOutput) return 0
  return statusOutput
    .split('\n')
    .filter(line => line.trim() !== '').length
}

export function createWorktreeExitDependencies(
  system: WorktreeExitSystem,
): WorktreeExitDependencies {
  return {
    getCurrentSession: system.getCurrentSession,
    inspectChanges: async session => {
      const status = await system.execute('git', ['status', '--porcelain'])
      const commits = await system.execute('git', [
        'rev-list',
        '--count',
        `${session.originalHeadCommit}..HEAD`,
      ])

      return {
        changedFileCount: countChangedFiles(status.stdout),
        commitCount: parseInt(commits.stdout.trim()) || 0,
      }
    },
    keepWorktree: system.keepWorktree,
    removeWorktree: system.removeWorktree,
    terminateTmux: system.terminateTmux,
    finalizeExit: session => {
      system.changeProcessCwd(session.originalCwd)
      system.setApplicationCwd(session.originalCwd)
      system.clearPersistedWorktree()
      system.clearPlansCache()
    },
    trackExit: (kind, summary: WorktreeChangeSummary) => {
      system.logExitEvent(
        kind === 'keep'
          ? 'tengu_worktree_kept'
          : 'tengu_worktree_removed',
        {
          commits: summary.commitCount,
          changed_files: summary.changedFileCount,
        },
      )
    },
    reportCleanupFailure: system.reportCleanupFailure,
  }
}
