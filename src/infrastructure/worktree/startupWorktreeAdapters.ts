import type { StartupWorktreeDependencies } from '../../application/worktree/enterStartupWorktree.js'
import type { MidSessionWorktreeEntrySession } from '../../application/worktree/enterMidSessionWorktree.js'

export type StartupWorktreeSystem = {
  hasCreateHook(): boolean
  isGit(): Promise<boolean>
  getDefaultSlug(): string
  getCwd(): string
  findCanonicalGitRoot(cwd: string): string | null
  findGitRoot(cwd: string): string | null
  reportResolvedToMainRepo(): void
  changeProcessCwd(cwd: string): void
  setCwd(cwd: string): void
  generateTmuxSessionName(repoPath: string, branch: string): string
  worktreeBranchName(slug: string): string
  getSessionId(): string
  createWorktree(
    sessionId: string,
    slug: string,
    tmuxSessionName: string | undefined,
    options: { prNumber: number } | undefined,
  ): Promise<MidSessionWorktreeEntrySession>
  logCreatedEvent(
    eventName: 'tengu_worktree_created',
    metadata: { tmux_enabled: boolean },
  ): void
  createTmuxSession(
    sessionName: string,
    worktreePath: string,
  ): Promise<{ created: boolean; error?: string }>
  setOriginalCwd(cwd: string): void
  setProjectRoot(cwd: string): void
  persistSession(session: MidSessionWorktreeEntrySession): void
  clearMemoryFileCaches(): void
  refreshHooksConfig(): void
}

export function createStartupWorktreeInfrastructure(
  system: StartupWorktreeSystem,
): StartupWorktreeDependencies {
  const switchWorkingDirectory = (cwd: string): void => {
    system.changeProcessCwd(cwd)
    system.setCwd(cwd)
  }

  return {
    hasCreateHook: system.hasCreateHook,
    isGit: system.isGit,
    getDefaultSlug: system.getDefaultSlug,
    getCwd: system.getCwd,
    findCanonicalGitRoot: system.findCanonicalGitRoot,
    findGitRoot: system.findGitRoot,
    reportResolvedToMainRepo: system.reportResolvedToMainRepo,
    switchWorkingDirectory,
    createTmuxSessionName: (repoPath, slug) =>
      system.generateTmuxSessionName(
        repoPath,
        system.worktreeBranchName(slug),
      ),
    getSessionId: system.getSessionId,
    createWorktree: system.createWorktree,
    trackCreated: tmuxEnabled => {
      system.logCreatedEvent('tengu_worktree_created', {
        tmux_enabled: tmuxEnabled,
      })
    },
    createTmuxSession: system.createTmuxSession,
    activateProjectWorktree: session => {
      switchWorkingDirectory(session.worktreePath)
      system.setOriginalCwd(system.getCwd())
      // A startup worktree is the session's project identity. Mid-session
      // EnterWorktree deliberately leaves projectRoot unchanged.
      system.setProjectRoot(system.getCwd())
      system.persistSession(session)
      system.clearMemoryFileCaches()
      // Settings and hooks were captured from the original cwd during setup;
      // refresh after switching so the worktree configuration takes effect.
      system.refreshHooksConfig()
    },
  }
}
