import { validateWorktreeSlug } from '../../domain/worktree/worktreeSlug.js'
import type { WorktreeSession } from '../../domain/worktree/worktreeSession.js'

export type SessionGitWorktreeCreateResult =
  | {
      worktreePath: string
      worktreeBranch: string
      headCommit: string
      existed: true
    }
  | {
      worktreePath: string
      worktreeBranch: string
      headCommit: string
      baseBranch: string
      existed: false
    }

export type WorktreeSessionCreationInput = {
  sessionId: string
  slug: string
  tmuxSessionName?: string
  prNumber?: number
}

export type WorktreeSessionCreationDependencies = {
  getCurrentWorkingDirectory(): string
  hasCreateHook(): boolean
  createHookWorktree(slug: string): Promise<{ worktreePath: string }>
  findGitRoot(): string | null
  getBranch(): Promise<string>
  createOrResumeGitWorktree(
    gitRoot: string,
    slug: string,
    prNumber?: number,
  ): Promise<SessionGitWorktreeCreateResult>
  prepareCreatedGitWorktree(
    gitRoot: string,
    worktreePath: string,
  ): Promise<void>
  getUsesSparsePaths(): boolean
  getNow(): number
  report(message: string): void
  setCurrentSession(session: WorktreeSession): void
  persistSession(session: WorktreeSession): void
}

export type WorktreeSessionCreationUseCase = {
  create(input: WorktreeSessionCreationInput): Promise<WorktreeSession>
}

/** Create and persist the active user worktree session. */
export async function createWorktreeSession(
  dependencies: WorktreeSessionCreationDependencies,
  input: WorktreeSessionCreationInput,
): Promise<WorktreeSession> {
  // Validate before consulting hooks or Git so every entry point shares the
  // same path-safety boundary.
  validateWorktreeSlug(input.slug)

  const originalCwd = dependencies.getCurrentWorkingDirectory()
  let session: WorktreeSession

  if (dependencies.hasCreateHook()) {
    const hookResult = await dependencies.createHookWorktree(input.slug)
    dependencies.report(
      `Created hook-based worktree at: ${hookResult.worktreePath}`,
    )
    session = {
      originalCwd,
      worktreePath: hookResult.worktreePath,
      worktreeName: input.slug,
      sessionId: input.sessionId,
      tmuxSessionName: input.tmuxSessionName,
      hookBased: true,
    }
  } else {
    const gitRoot = dependencies.findGitRoot()
    if (!gitRoot) {
      throw new Error(
        'Cannot create a worktree: not in a git repository and no WorktreeCreate hooks are configured. ' +
          'Configure WorktreeCreate/WorktreeRemove hooks in settings.json to use worktree isolation with other VCS systems.',
      )
    }

    const originalBranch = await dependencies.getBranch()
    const createStart = dependencies.getNow()
    const result = await dependencies.createOrResumeGitWorktree(
      gitRoot,
      input.slug,
      input.prNumber,
    )

    let creationDurationMs: number | undefined
    if (result.existed) {
      dependencies.report(`Resuming existing worktree at: ${result.worktreePath}`)
    } else {
      dependencies.report(
        `Created worktree at: ${result.worktreePath} on branch: ${result.worktreeBranch}`,
      )
      await dependencies.prepareCreatedGitWorktree(
        gitRoot,
        result.worktreePath,
      )
      creationDurationMs = dependencies.getNow() - createStart
    }

    session = {
      originalCwd,
      worktreePath: result.worktreePath,
      worktreeName: input.slug,
      worktreeBranch: result.worktreeBranch,
      originalBranch,
      originalHeadCommit: result.headCommit,
      sessionId: input.sessionId,
      tmuxSessionName: input.tmuxSessionName,
      creationDurationMs,
      usedSparsePaths: dependencies.getUsesSparsePaths(),
    }
  }

  dependencies.setCurrentSession(session)
  dependencies.persistSession(session)
  return session
}

export function createWorktreeSessionUseCase(
  dependencies: WorktreeSessionCreationDependencies,
): WorktreeSessionCreationUseCase {
  return {
    create: input => createWorktreeSession(dependencies, input),
  }
}
