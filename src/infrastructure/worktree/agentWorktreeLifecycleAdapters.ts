import { utimes } from 'fs/promises'
import type {
  AgentWorktreeLifecycleDependencies,
  GitAgentWorktreeRemovalDependencies,
  GitAgentWorktree,
} from '../../application/worktree/agentWorktreeLifecycle.js'
import type { WorktreeHookRuntime } from '../../application/ports/worktreeHooks.js'
import { getCwd } from '../../utils/cwd.js'
import { logForDebugging } from '../../utils/debug.js'
import { execFileNoThrowWithCwd } from '../../utils/execFileNoThrow.js'
import { findCanonicalGitRoot, gitExe } from '../../utils/git.js'
import { hasWorktreeChanges } from './agentWorktreeChangeDetector.js'
import {
  createOrResumeGitWorktree,
  type GitWorktreeCreateResult,
} from './gitWorktreeRepository.js'
import { performWorktreePostCreationSetup } from './worktreePostCreation.js'
import { worktreeBranchName, worktreePathFor } from './worktreePaths.js'

type GitCommandResult = {
  code: number
  stderr: string
}

type ReportOptions = {
  level: 'warn' | 'error'
}

export type AgentWorktreeLifecycleSystem = {
  getCwd(): string
  findCanonicalGitRoot(cwd: string): string | null
  createOrResumeGitWorktree(
    gitRoot: string,
    worktreePath: string,
    worktreeBranch: string,
  ): Promise<GitWorktreeCreateResult>
  prepareCreatedGitWorktree(
    gitRoot: string,
    worktreePath: string,
  ): Promise<void>
  touchWorktree(worktreePath: string): Promise<void>
  executeGit(args: string[], cwd: string): Promise<GitCommandResult>
  hasWorktreeChanges(
    worktreePath: string,
    headCommit: string,
  ): Promise<boolean>
  report(message: string, options?: ReportOptions): void
}

const productionSystem: AgentWorktreeLifecycleSystem = {
  getCwd,
  findCanonicalGitRoot,
  createOrResumeGitWorktree: (gitRoot, worktreePath, worktreeBranch) =>
    createOrResumeGitWorktree(gitRoot, worktreePath, worktreeBranch),
  prepareCreatedGitWorktree: performWorktreePostCreationSetup,
  touchWorktree: async worktreePath => {
    const now = new Date()
    await utimes(worktreePath, now, now)
  },
  executeGit: (args, cwd) =>
    execFileNoThrowWithCwd(gitExe(), args, { cwd }),
  hasWorktreeChanges,
  report: logForDebugging,
}

export function createAgentWorktreeLifecycleDependencies(
  resolveHooks: () => WorktreeHookRuntime,
  system: AgentWorktreeLifecycleSystem = productionSystem,
): AgentWorktreeLifecycleDependencies {
  let hooks: WorktreeHookRuntime | undefined
  const getHooks = (): WorktreeHookRuntime => (hooks ??= resolveHooks())

  return {
    hasCreateHook: () => getHooks().hasWorktreeCreateHook(),
    createHookWorktree: slug =>
      getHooks().executeWorktreeCreateHook(slug),
    removeHookWorktree: worktreePath =>
      getHooks().executeWorktreeRemoveHook(worktreePath),
    createOrResumeGitWorktree: async slug => {
      // Agent worktrees always live under the canonical repository, including
      // when an agent is spawned from another linked worktree.
      const gitRoot = system.findCanonicalGitRoot(system.getCwd())
      if (!gitRoot) return null

      const result = await system.createOrResumeGitWorktree(
        gitRoot,
        worktreePathFor(gitRoot, slug),
        worktreeBranchName(slug),
      )
      const worktree: GitAgentWorktree = {
        worktreePath: result.worktreePath,
        worktreeBranch: result.worktreeBranch,
        headCommit: result.headCommit,
        gitRoot,
        existed: result.existed,
      }
      return worktree
    },
    prepareCreatedGitWorktree: system.prepareCreatedGitWorktree,
    touchGitWorktree: system.touchWorktree,
    ...createGitAgentWorktreeRemovalDependencies(system),
    hasWorktreeChanges: system.hasWorktreeChanges,
  }
}

export function createGitAgentWorktreeRemovalDependencies(
  system: AgentWorktreeLifecycleSystem = productionSystem,
): GitAgentWorktreeRemovalDependencies {
  return {
    removeGitWorktree: (worktreePath, gitRoot) =>
      system.executeGit(
        ['worktree', 'remove', '--force', worktreePath],
        gitRoot,
      ),
    deleteGitBranch: (worktreeBranch, gitRoot) =>
      system.executeGit(['branch', '-D', worktreeBranch], gitRoot),
    report: system.report,
  }
}
