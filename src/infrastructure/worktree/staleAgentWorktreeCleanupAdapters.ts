import { readdir, stat } from 'fs/promises'
import type {
  StaleAgentWorktreeCleanupDependencies,
  StaleAgentWorktreeRemoval,
} from '../../application/worktree/staleAgentWorktreeCleanup.js'
import type { RemoveAgentWorktreeInput } from '../../application/worktree/agentWorktreeLifecycle.js'
import { getCwd } from '../../utils/cwd.js'
import { logForDebugging } from '../../utils/debug.js'
import { execFileNoThrowWithCwd } from '../../utils/execFileNoThrow.js'
import { findCanonicalGitRoot, gitExe } from '../../utils/git.js'
import {
  worktreeBranchName,
  worktreePathFor,
  worktreesDir,
} from './worktreePaths.js'

type GitCommandResult = {
  code: number
  stdout: string
}

export type StaleAgentWorktreeCleanupSystem = {
  getCwd(): string
  findCanonicalGitRoot(cwd: string): string | null
  readDirectory(path: string): Promise<string[]>
  getMtimeMs(path: string): Promise<number>
  executeGit(args: string[], cwd: string): Promise<GitCommandResult>
  report(message: string): void
}

export type StaleAgentWorktreeCleanupComposition = {
  getCurrentWorktreePath(): string | undefined
  removeGitWorktree(input: RemoveAgentWorktreeInput): Promise<boolean>
}

const productionSystem: StaleAgentWorktreeCleanupSystem = {
  getCwd,
  findCanonicalGitRoot,
  readDirectory: path => readdir(path),
  getMtimeMs: async path => (await stat(path)).mtimeMs,
  executeGit: (args, cwd) =>
    execFileNoThrowWithCwd(gitExe(), args, { cwd }),
  report: logForDebugging,
}

export function createStaleAgentWorktreeCleanupDependencies(
  composition: StaleAgentWorktreeCleanupComposition,
  system: StaleAgentWorktreeCleanupSystem = productionSystem,
): StaleAgentWorktreeCleanupDependencies {
  return {
    findCanonicalGitRoot: () =>
      system.findCanonicalGitRoot(system.getCwd()),
    listWorktreeSlugs: async gitRoot => {
      try {
        return await system.readDirectory(worktreesDir(gitRoot))
      } catch {
        return null
      }
    },
    getCurrentWorktreePath: composition.getCurrentWorktreePath,
    getWorktreePath: worktreePathFor,
    getMtimeMs: async worktreePath => {
      try {
        return await system.getMtimeMs(worktreePath)
      } catch {
        return null
      }
    },
    isSafeToRemove: async worktreePath => {
      // Run both independent checks even when one fails. This preserves the
      // established latency and fail-closed behavior for corrupted worktrees.
      const [status, unpushed] = await Promise.all([
        system.executeGit(
          ['--no-optional-locks', 'status', '--porcelain', '-uno'],
          worktreePath,
        ),
        system.executeGit(
          ['rev-list', '--max-count=1', 'HEAD', '--not', '--remotes'],
          worktreePath,
        ),
      ])
      return (
        status.code === 0 &&
        status.stdout.trim().length === 0 &&
        unpushed.code === 0 &&
        unpushed.stdout.trim().length === 0
      )
    },
    removeWorktree: (input: StaleAgentWorktreeRemoval) =>
      composition.removeGitWorktree({
        worktreePath: input.worktreePath,
        worktreeBranch: worktreeBranchName(input.slug),
        gitRoot: input.gitRoot,
      }),
    pruneWorktrees: async gitRoot => {
      await system.executeGit(['worktree', 'prune'], gitRoot)
    },
    reportRemoved: count => {
      system.report(
        `cleanupStaleAgentWorktrees: removed ${count} stale worktree(s)`,
      )
    },
  }
}
