import type {
  MidSessionWorktreeEntryDependencies,
  MidSessionWorktreeEntrySession,
} from '../../application/worktree/enterMidSessionWorktree.js'

type WorktreeCreatedEventMetadata = {
  mid_session: true
}

export type MidSessionWorktreeEntrySystem = {
  getCurrentSession(): MidSessionWorktreeEntrySession | null
  getCwd(): string
  findCanonicalGitRoot(cwd: string): string | null
  changeProcessCwd(cwd: string): void
  setCwd(cwd: string): void
  getDefaultSlug(): string
  getSessionId(): string
  createWorktree(
    sessionId: string,
    slug: string,
  ): Promise<MidSessionWorktreeEntrySession>
  setOriginalCwd(cwd: string): void
  persistSession(session: MidSessionWorktreeEntrySession): void
  clearSystemPromptSections(): void
  clearMemoryFileCaches(): void
  clearPlansCache(): void
  logCreatedEvent(
    eventName: 'tengu_worktree_created',
    metadata: WorktreeCreatedEventMetadata,
  ): void
}

export function createMidSessionWorktreeEntryInfrastructure(
  system: MidSessionWorktreeEntrySystem,
): MidSessionWorktreeEntryDependencies {
  return {
    getCurrentSession: system.getCurrentSession,
    getCwd: system.getCwd,
    findCanonicalGitRoot: system.findCanonicalGitRoot,
    switchWorkingDirectory: cwd => {
      system.changeProcessCwd(cwd)
      system.setCwd(cwd)
    },
    getDefaultSlug: system.getDefaultSlug,
    getSessionId: system.getSessionId,
    createWorktree: system.createWorktree,
    setOriginalCwd: system.setOriginalCwd,
    persistSession: system.persistSession,
    clearCwdContext: () => {
      system.clearSystemPromptSections()
      system.clearMemoryFileCaches()
      system.clearPlansCache()
    },
    trackCreated: () => {
      system.logCreatedEvent('tengu_worktree_created', {
        mid_session: true,
      })
    },
  }
}
