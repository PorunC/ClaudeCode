import { validateWorktreeSlug } from '../../domain/worktree/worktreeSlug.js'

type ReportOptions = {
  level: 'warn' | 'error'
}

type GitCommandResult = {
  code: number
  stderr: string
}

export type AgentWorktree = {
  worktreePath: string
  worktreeBranch?: string
  headCommit?: string
  gitRoot?: string
  hookBased?: boolean
}

export type GitAgentWorktree = {
  worktreePath: string
  worktreeBranch: string
  headCommit: string
  gitRoot: string
  existed: boolean
}

export type AgentWorktreeLifecycleDependencies = {
  hasCreateHook(): boolean
  createHookWorktree(slug: string): Promise<{ worktreePath: string }>
  removeHookWorktree(worktreePath: string): Promise<boolean>
  createOrResumeGitWorktree(slug: string): Promise<GitAgentWorktree | null>
  prepareCreatedGitWorktree(
    gitRoot: string,
    worktreePath: string,
  ): Promise<void>
  touchGitWorktree(worktreePath: string): Promise<void>
  removeGitWorktree(
    worktreePath: string,
    gitRoot: string,
  ): Promise<GitCommandResult>
  deleteGitBranch(
    worktreeBranch: string,
    gitRoot: string,
  ): Promise<GitCommandResult>
  hasWorktreeChanges(
    worktreePath: string,
    headCommit: string,
  ): Promise<boolean>
  report(message: string, options?: ReportOptions): void
}

export type GitAgentWorktreeRemovalDependencies = Pick<
  AgentWorktreeLifecycleDependencies,
  'removeGitWorktree' | 'deleteGitBranch' | 'report'
>

export type RemoveAgentWorktreeInput = {
  worktreePath: string
  worktreeBranch?: string
  gitRoot?: string
  hookBased?: boolean
}

export type AgentWorktreeLifecycle = {
  create(slug: string): Promise<AgentWorktree>
  remove(input: RemoveAgentWorktreeInput): Promise<boolean>
  hasChanges(worktreePath: string, headCommit: string): Promise<boolean>
}

/** Create or resume an isolated worktree without mutating session state. */
export async function createAgentWorktree(
  dependencies: AgentWorktreeLifecycleDependencies,
  slug: string,
): Promise<AgentWorktree> {
  // Validation must precede hook discovery and every other side effect.
  validateWorktreeSlug(slug)

  if (dependencies.hasCreateHook()) {
    const hookResult = await dependencies.createHookWorktree(slug)
    dependencies.report(
      `Created hook-based agent worktree at: ${hookResult.worktreePath}`,
    )
    return { worktreePath: hookResult.worktreePath, hookBased: true }
  }

  const gitWorktree = await dependencies.createOrResumeGitWorktree(slug)
  if (!gitWorktree) {
    throw new Error(
      'Cannot create agent worktree: not in a git repository and no WorktreeCreate hooks are configured. ' +
        'Configure WorktreeCreate/WorktreeRemove hooks in settings.json to use worktree isolation with other VCS systems.',
    )
  }

  const { worktreePath, worktreeBranch, headCommit, gitRoot, existed } =
    gitWorktree
  if (existed) {
    await dependencies.touchGitWorktree(worktreePath)
    dependencies.report(`Resuming existing agent worktree at: ${worktreePath}`)
  } else {
    dependencies.report(
      `Created agent worktree at: ${worktreePath} on branch: ${worktreeBranch}`,
    )
    await dependencies.prepareCreatedGitWorktree(gitRoot, worktreePath)
  }

  return { worktreePath, worktreeBranch, headCommit, gitRoot }
}

/** Remove a hook- or Git-backed agent worktree and its temporary branch. */
export async function removeAgentWorktree(
  dependencies: AgentWorktreeLifecycleDependencies,
  input: RemoveAgentWorktreeInput,
): Promise<boolean> {
  const { worktreePath, worktreeBranch, gitRoot, hookBased } = input
  if (hookBased) {
    const hookRan = await dependencies.removeHookWorktree(worktreePath)
    if (hookRan) {
      dependencies.report(
        `Removed hook-based agent worktree at: ${worktreePath}`,
      )
    } else {
      dependencies.report(
        `No WorktreeRemove hook configured, hook-based agent worktree left at: ${worktreePath}`,
        { level: 'warn' },
      )
    }
    return hookRan
  }

  return removeGitAgentWorktree(dependencies, input)
}

export async function removeGitAgentWorktree(
  dependencies: GitAgentWorktreeRemovalDependencies,
  input: RemoveAgentWorktreeInput,
): Promise<boolean> {
  const { worktreePath, worktreeBranch, gitRoot } = input
  if (!gitRoot) {
    dependencies.report('Cannot remove agent worktree: no git root provided', {
      level: 'error',
    })
    return false
  }

  const { code: removeCode, stderr: removeError } =
    await dependencies.removeGitWorktree(worktreePath, gitRoot)
  if (removeCode !== 0) {
    dependencies.report(`Failed to remove agent worktree: ${removeError}`, {
      level: 'error',
    })
    return false
  }
  dependencies.report(`Removed agent worktree at: ${worktreePath}`)

  if (!worktreeBranch) return true

  const { code: deleteBranchCode, stderr: deleteBranchError } =
    await dependencies.deleteGitBranch(worktreeBranch, gitRoot)
  if (deleteBranchCode !== 0) {
    dependencies.report(
      `Could not delete agent worktree branch: ${deleteBranchError}`,
      { level: 'error' },
    )
  }
  return true
}

export function createAgentWorktreeLifecycle(
  dependencies: AgentWorktreeLifecycleDependencies,
): AgentWorktreeLifecycle {
  return {
    create: slug => createAgentWorktree(dependencies, slug),
    remove: input => removeAgentWorktree(dependencies, input),
    hasChanges: dependencies.hasWorktreeChanges,
  }
}
