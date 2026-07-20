export type MidSessionWorktreeEntrySession = {
  originalCwd: string
  worktreePath: string
  worktreeName: string
  worktreeBranch?: string
  originalBranch?: string
  originalHeadCommit?: string
  sessionId: string
  tmuxSessionName?: string
  hookBased?: boolean
  creationDurationMs?: number
  usedSparsePaths?: boolean
}

export type MidSessionWorktreeEntryInput = {
  name?: string
}

export type MidSessionWorktreeEntryDependencies = {
  getCurrentSession(): MidSessionWorktreeEntrySession | null
  getCwd(): string
  findCanonicalGitRoot(cwd: string): string | null
  switchWorkingDirectory(cwd: string): void
  getDefaultSlug(): string
  getSessionId(): string
  createWorktree(
    sessionId: string,
    slug: string,
  ): Promise<MidSessionWorktreeEntrySession>
  setOriginalCwd(cwd: string): void
  persistSession(session: MidSessionWorktreeEntrySession): void
  clearCwdContext(): void
  trackCreated(): void
}

export type EnterMidSessionWorktreeResult = {
  session: MidSessionWorktreeEntrySession
}

export type MidSessionWorktreeEntryUseCase = {
  enter(
    input: MidSessionWorktreeEntryInput,
  ): Promise<EnterMidSessionWorktreeResult>
}

/** Create and activate an EnterWorktree session without owning concrete I/O. */
export async function enterMidSessionWorktree(
  dependencies: MidSessionWorktreeEntryDependencies,
  input: MidSessionWorktreeEntryInput,
): Promise<EnterMidSessionWorktreeResult> {
  if (dependencies.getCurrentSession()) {
    throw new Error('Already in a worktree session')
  }

  const mainRepoRoot = dependencies.findCanonicalGitRoot(
    dependencies.getCwd(),
  )
  if (mainRepoRoot && mainRepoRoot !== dependencies.getCwd()) {
    dependencies.switchWorkingDirectory(mainRepoRoot)
  }

  const slug = input.name ?? dependencies.getDefaultSlug()
  const session = await dependencies.createWorktree(
    dependencies.getSessionId(),
    slug,
  )

  dependencies.switchWorkingDirectory(session.worktreePath)
  dependencies.setOriginalCwd(dependencies.getCwd())
  dependencies.persistSession(session)
  dependencies.clearCwdContext()
  dependencies.trackCreated()

  return { session }
}

export function createMidSessionWorktreeEntryUseCase(
  dependencies: MidSessionWorktreeEntryDependencies,
): MidSessionWorktreeEntryUseCase {
  return {
    enter: input => enterMidSessionWorktree(dependencies, input),
  }
}
