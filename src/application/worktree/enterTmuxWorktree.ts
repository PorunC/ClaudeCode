import { parsePRReference } from '../../domain/worktree/worktreeReference.js'
import { validateWorktreeSlug } from '../../domain/worktree/worktreeSlug.js'

export type TmuxWorktreeFastPathInput = {
  requestedName?: string
  forceClassicTmux: boolean
  forwardedArgs: string[]
}

export type TmuxWorktreeFastPathResult = {
  handled: boolean
  error?: string
}

export type TmuxWorktreeLaunchRequest = {
  forceClassicTmux: boolean
  forwardedArgs: string[]
  repositoryName: string
  worktreeName: string
  worktreePath: string
}

export type TmuxGitWorktreeCreateResult =
  | {
      worktreePath: string
      existed: true
    }
  | {
      worktreePath: string
      baseBranch: string
      existed: false
    }

export type TmuxWorktreeFastPathDependencies = {
  getPlatform(): NodeJS.Platform
  isTmuxAvailable(): boolean
  getDefaultSlug(): string
  hasCreateHook(): boolean
  createHookWorktree(slug: string): Promise<{ worktreePath: string }>
  getHookRepositoryName(): string
  findCanonicalGitRoot(): string | null
  getRepositoryName(repoRoot: string): string
  createOrResumeGitWorktree(
    repoRoot: string,
    slug: string,
    prNumber?: number,
  ): Promise<TmuxGitWorktreeCreateResult>
  prepareCreatedGitWorktree(
    repoRoot: string,
    worktreePath: string,
  ): Promise<void>
  reportHookWorktree(worktreePath: string): void
  reportCreatedWorktree(worktreePath: string, baseBranch: string): void
  formatError(error: unknown): string
  launchTmux(request: TmuxWorktreeLaunchRequest): void
}

export type TmuxWorktreeFastPathUseCase = {
  execute(input: TmuxWorktreeFastPathInput): Promise<TmuxWorktreeFastPathResult>
}

/** Create a fast-path worktree and hand control to the tmux launcher. */
export async function enterTmuxWorktree(
  dependencies: TmuxWorktreeFastPathDependencies,
  input: TmuxWorktreeFastPathInput,
): Promise<TmuxWorktreeFastPathResult> {
  const platform = dependencies.getPlatform()
  if (platform === 'win32') {
    return {
      handled: false,
      error: 'Error: --tmux is not supported on Windows',
    }
  }

  if (!dependencies.isTmuxAvailable()) {
    const installHint =
      platform === 'darwin'
        ? 'Install tmux with: brew install tmux'
        : 'Install tmux with: sudo apt install tmux'
    return {
      handled: false,
      error: `Error: tmux is not installed. ${installHint}`,
    }
  }

  let worktreeName = input.requestedName
  let prNumber: number | null = null
  if (worktreeName) {
    prNumber = parsePRReference(worktreeName)
    if (prNumber !== null) worktreeName = `pr-${prNumber}`
  }
  if (!worktreeName) worktreeName = dependencies.getDefaultSlug()

  try {
    validateWorktreeSlug(worktreeName)
  } catch (error) {
    return {
      handled: false,
      error: `Error: ${(error as Error).message}`,
    }
  }

  let repositoryName: string
  let worktreePath: string
  if (dependencies.hasCreateHook()) {
    try {
      worktreePath = (
        await dependencies.createHookWorktree(worktreeName)
      ).worktreePath
    } catch (error) {
      return {
        handled: false,
        error: `Error: ${dependencies.formatError(error)}`,
      }
    }
    repositoryName = dependencies.getHookRepositoryName()
    dependencies.reportHookWorktree(worktreePath)
  } else {
    const repoRoot = dependencies.findCanonicalGitRoot()
    if (!repoRoot) {
      return {
        handled: false,
        error: 'Error: --worktree requires a git repository',
      }
    }

    repositoryName = dependencies.getRepositoryName(repoRoot)
    try {
      const result = await dependencies.createOrResumeGitWorktree(
        repoRoot,
        worktreeName,
        prNumber ?? undefined,
      )
      worktreePath = result.worktreePath
      if (!result.existed) {
        dependencies.reportCreatedWorktree(worktreePath, result.baseBranch)
        await dependencies.prepareCreatedGitWorktree(repoRoot, worktreePath)
      }
    } catch (error) {
      return {
        handled: false,
        error: `Error: ${dependencies.formatError(error)}`,
      }
    }
  }

  dependencies.launchTmux({
    forceClassicTmux: input.forceClassicTmux,
    forwardedArgs: input.forwardedArgs,
    repositoryName,
    worktreeName,
    worktreePath,
  })
  return { handled: true }
}

export function createTmuxWorktreeFastPathUseCase(
  dependencies: TmuxWorktreeFastPathDependencies,
): TmuxWorktreeFastPathUseCase {
  return {
    execute: input => enterTmuxWorktree(dependencies, input),
  }
}
