import type { MidSessionWorktreeEntrySession } from './enterMidSessionWorktree.js'

export type StartupWorktreeTmuxResult =
  | { kind: 'created'; sessionName: string }
  | { kind: 'failed'; sessionName: string; error?: string }

export type StartupWorktreeInput = {
  name?: string
  tmuxEnabled: boolean
  prNumber?: number
  onTmuxResult(result: StartupWorktreeTmuxResult): void
}

export type StartupWorktreeFailure =
  | { kind: 'worktree-unavailable' }
  | { kind: 'canonical-root-unavailable' }
  | { kind: 'creation-failed'; error: unknown }

export type EnterStartupWorktreeResult =
  | StartupWorktreeFailure
  | {
      kind: 'entered'
      session: MidSessionWorktreeEntrySession
    }

export type StartupWorktreeDependencies = {
  hasCreateHook(): boolean
  isGit(): Promise<boolean>
  getDefaultSlug(): string
  getCwd(): string
  findCanonicalGitRoot(cwd: string): string | null
  findGitRoot(cwd: string): string | null
  reportResolvedToMainRepo(): void
  switchWorkingDirectory(cwd: string): void
  createTmuxSessionName(repoPath: string, slug: string): string
  getSessionId(): string
  createWorktree(
    sessionId: string,
    slug: string,
    tmuxSessionName: string | undefined,
    options: { prNumber: number } | undefined,
  ): Promise<MidSessionWorktreeEntrySession>
  trackCreated(tmuxEnabled: boolean): void
  createTmuxSession(
    sessionName: string,
    worktreePath: string,
  ): Promise<{ created: boolean; error?: string }>
  activateProjectWorktree(session: MidSessionWorktreeEntrySession): void
}

export type StartupWorktreeUseCase = {
  enter(input: StartupWorktreeInput): Promise<EnterStartupWorktreeResult>
}

/** Create and activate a startup-level project worktree. */
export async function enterStartupWorktree(
  dependencies: StartupWorktreeDependencies,
  input: StartupWorktreeInput,
): Promise<EnterStartupWorktreeResult> {
  // Hook-configured sessions can proceed without Git so creation can delegate
  // to a VCS-specific WorktreeCreate hook.
  const hasHook = dependencies.hasCreateHook()
  const inGit = await dependencies.isGit()
  if (!hasHook && !inGit) return { kind: 'worktree-unavailable' }

  const slug = input.prNumber
    ? `pr-${input.prNumber}`
    : (input.name ?? dependencies.getDefaultSlug())

  let tmuxSessionName: string | undefined
  if (inGit) {
    // Run the Git preamble even when hooks are configured. This keeps tmux
    // naming and main-repository resolution consistent for Git users.
    const mainRepoRoot = dependencies.findCanonicalGitRoot(
      dependencies.getCwd(),
    )
    if (!mainRepoRoot) return { kind: 'canonical-root-unavailable' }

    if (
      mainRepoRoot !==
      (dependencies.findGitRoot(dependencies.getCwd()) ??
        dependencies.getCwd())
    ) {
      dependencies.reportResolvedToMainRepo()
      dependencies.switchWorkingDirectory(mainRepoRoot)
    }

    tmuxSessionName = input.tmuxEnabled
      ? dependencies.createTmuxSessionName(mainRepoRoot, slug)
      : undefined
  } else {
    tmuxSessionName = input.tmuxEnabled
      ? dependencies.createTmuxSessionName(dependencies.getCwd(), slug)
      : undefined
  }

  let session: MidSessionWorktreeEntrySession
  try {
    session = await dependencies.createWorktree(
      dependencies.getSessionId(),
      slug,
      tmuxSessionName,
      input.prNumber ? { prNumber: input.prNumber } : undefined,
    )
  } catch (error) {
    return { kind: 'creation-failed', error }
  }

  dependencies.trackCreated(input.tmuxEnabled)

  if (input.tmuxEnabled && tmuxSessionName) {
    const tmuxResult = await dependencies.createTmuxSession(
      tmuxSessionName,
      session.worktreePath,
    )
    input.onTmuxResult(
      tmuxResult.created
        ? { kind: 'created', sessionName: tmuxSessionName }
        : {
            kind: 'failed',
            sessionName: tmuxSessionName,
            error: tmuxResult.error,
          },
    )
  }

  dependencies.activateProjectWorktree(session)
  return { kind: 'entered', session }
}

export function createStartupWorktreeUseCase(
  dependencies: StartupWorktreeDependencies,
): StartupWorktreeUseCase {
  return {
    enter: input => enterStartupWorktree(dependencies, input),
  }
}
