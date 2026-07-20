import type { WorktreeHookRuntime } from '../../application/ports/worktreeHooks.js'
import type {
  SessionGitWorktreeCreateResult,
  WorktreeSessionCreationDependencies,
} from '../../application/worktree/createWorktreeSession.js'
import type { WorktreeSession } from '../../domain/worktree/worktreeSession.js'
import {
  worktreeBranchName,
  worktreePathFor,
} from './worktreePaths.js'
import {
  createOrResumeGitWorktree,
  type GitWorktreeCreateResult,
} from './gitWorktreeRepository.js'
import { performWorktreePostCreationSetup } from './worktreePostCreation.js'
import {
  getCwd,
} from '../../utils/cwd.js'
import { logForDebugging } from '../../utils/debug.js'
import { findGitRoot, getBranch } from '../../utils/git.js'
import { saveCurrentProjectConfig } from '../../utils/config.js'
import { getInitialSettings } from '../../utils/settings/settings.js'
import type { WorktreeSessionState } from '../../application/worktree/worktreeSessionState.js'

export type WorktreeSessionCreationSystem = {
  getCwd(): string
  findGitRoot(cwd: string): string | null
  getBranch(): Promise<string>
  createOrResumeGitWorktree(
    gitRoot: string,
    worktreePath: string,
    worktreeBranch: string,
    options?: { prNumber?: number },
  ): Promise<GitWorktreeCreateResult>
  prepareCreatedGitWorktree(
    gitRoot: string,
    worktreePath: string,
  ): Promise<void>
  getSparsePaths(): string[] | undefined
  getNow(): number
  report(message: string): void
  persistSession(session: WorktreeSession): void
}

const productionSystem: WorktreeSessionCreationSystem = {
  getCwd,
  findGitRoot,
  getBranch,
  createOrResumeGitWorktree,
  prepareCreatedGitWorktree: performWorktreePostCreationSetup,
  getSparsePaths: () => getInitialSettings().worktree?.sparsePaths,
  getNow: Date.now,
  report: logForDebugging,
  persistSession: session => {
    saveCurrentProjectConfig(current => ({
      ...current,
      activeWorktreeSession: session,
    }))
  },
}

function mapGitResult(
  result: GitWorktreeCreateResult,
): SessionGitWorktreeCreateResult {
  if (result.existed) {
    return {
      worktreePath: result.worktreePath,
      worktreeBranch: result.worktreeBranch,
      headCommit: result.headCommit,
      existed: true,
    }
  }
  return {
    worktreePath: result.worktreePath,
    worktreeBranch: result.worktreeBranch,
    headCommit: result.headCommit,
    baseBranch: result.baseBranch,
    existed: false,
  }
}

/** Adapt production Git, settings, state, and hook APIs to session creation. */
export function createWorktreeSessionCreationDependencies(
  resolveHooks: () => WorktreeHookRuntime,
  sessionState: WorktreeSessionState,
  system: WorktreeSessionCreationSystem = productionSystem,
): WorktreeSessionCreationDependencies {
  let hooks: WorktreeHookRuntime | undefined
  const getHooks = (): WorktreeHookRuntime => (hooks ??= resolveHooks())

  return {
    getCurrentWorkingDirectory: system.getCwd,
    hasCreateHook: () => getHooks().hasWorktreeCreateHook(),
    createHookWorktree: slug => getHooks().executeWorktreeCreateHook(slug),
    findGitRoot: () => system.findGitRoot(system.getCwd()),
    getBranch: system.getBranch,
    createOrResumeGitWorktree: async (gitRoot, slug, prNumber) => {
      const result = await system.createOrResumeGitWorktree(
        gitRoot,
        worktreePathFor(gitRoot, slug),
        worktreeBranchName(slug),
        prNumber === undefined ? undefined : { prNumber },
      )
      return mapGitResult(result)
    },
    prepareCreatedGitWorktree: system.prepareCreatedGitWorktree,
    getUsesSparsePaths: () => Boolean(system.getSparsePaths()?.length),
    getNow: system.getNow,
    report: system.report,
    setCurrentSession: sessionState.setCurrent,
    persistSession: system.persistSession,
  }
}
