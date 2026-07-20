import type {
  MidSessionWorktreeExitDependencies,
  MidSessionWorktreeExitAction,
} from '../../application/worktree/exitMidSessionWorktree.js'
import type { WorktreeExitSession } from '../../application/worktree/exitWorktree.js'
import type { WorktreeChangeSummary } from '../../domain/worktree/worktreeExitPolicy.js'

type CommandResult = {
  code: number
  stdout: string
}

type WorktreeExitEventName =
  | 'tengu_worktree_kept'
  | 'tengu_worktree_removed'

type WorktreeExitEventMetadata = {
  mid_session: true
  commits: number
  changed_files: number
}

export type MidSessionWorktreeExitSystem = {
  getCurrentSession(): WorktreeExitSession | null
  execute(command: string, args: string[]): Promise<CommandResult>
  keepWorktree(): Promise<void>
  removeWorktree(): Promise<void>
  terminateTmux(sessionName: string): Promise<unknown>
  setCwd(cwd: string): void
  refreshHooksConfig(): void
  clearPersistedWorktree(): void
  clearSystemPromptSections(): void
  clearMemoryFileCaches(): void
  clearPlansCache(): void
  logExitEvent(
    eventName: WorktreeExitEventName,
    metadata: WorktreeExitEventMetadata,
  ): void
}

export type MidSessionWorktreeExitInfrastructure = Omit<
  MidSessionWorktreeExitDependencies,
  'getProjectRoot' | 'getOriginalCwd' | 'setOriginalCwd' | 'setProjectRoot'
>

export function createMidSessionWorktreeExitInfrastructure(
  system: MidSessionWorktreeExitSystem,
): MidSessionWorktreeExitInfrastructure {
  return {
    getCurrentSession: system.getCurrentSession,
    inspectChanges: async session => {
      const status = await system.execute('git', [
        '-C',
        session.worktreePath,
        'status',
        '--porcelain',
      ])
      if (status.code !== 0 || !session.originalHeadCommit) return null

      const revList = await system.execute('git', [
        '-C',
        session.worktreePath,
        'rev-list',
        '--count',
        `${session.originalHeadCommit}..HEAD`,
      ])
      if (revList.code !== 0) return null

      return {
        changedFileCount: status.stdout
          .split('\n')
          .filter(line => line.trim() !== '').length,
        commitCount: parseInt(revList.stdout.trim(), 10) || 0,
      }
    },
    keepWorktree: system.keepWorktree,
    removeWorktree: system.removeWorktree,
    terminateTmux: system.terminateTmux,
    setCwd: system.setCwd,
    refreshHooksConfig: system.refreshHooksConfig,
    clearPersistedWorktree: system.clearPersistedWorktree,
    clearSystemPromptSections: system.clearSystemPromptSections,
    clearMemoryFileCaches: system.clearMemoryFileCaches,
    clearPlansCache: system.clearPlansCache,
    trackExit: (
      kind: MidSessionWorktreeExitAction,
      summary: WorktreeChangeSummary,
    ) => {
      system.logExitEvent(
        kind === 'keep'
          ? 'tengu_worktree_kept'
          : 'tengu_worktree_removed',
        {
          mid_session: true,
          commits: summary.commitCount,
          changed_files: summary.changedFileCount,
        },
      )
    },
  }
}
