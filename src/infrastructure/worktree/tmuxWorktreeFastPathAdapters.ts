import { spawnSync } from 'child_process'
import { basename } from 'path'
import type {
  TmuxGitWorktreeCreateResult,
  TmuxWorktreeFastPathDependencies,
} from '../../application/worktree/enterTmuxWorktree.js'
import type { WorktreeHookRuntime } from '../../application/ports/worktreeHooks.js'
import { getCwd } from '../../utils/cwd.js'
import { errorMessage } from '../../utils/errors.js'
import { findCanonicalGitRoot } from '../../utils/git.js'
import { isInITerm2 } from '../../utils/swarm/backends/detection.js'
import { createOrResumeGitWorktree } from './gitWorktreeRepository.js'
import {
  worktreeBranchName,
  worktreePathFor,
} from './worktreePaths.js'
import { performWorktreePostCreationSetup } from './worktreePostCreation.js'
import {
  launchTmuxWorktree,
  type TmuxWorktreeLauncherSystem,
} from '../session/tmuxWorktreeLauncher.js'

export type TmuxWorktreeFastPathOutput = {
  reportHookWorktree(worktreePath: string): void
  reportCreatedWorktree(worktreePath: string, baseBranch: string): void
  reportITerm2Tip(): void
}

const productionLauncherSystem: TmuxWorktreeLauncherSystem = {
  spawn: (command, args, options) =>
    spawnSync(command, args, options) as {
      status: number | null
      stdout?: string | null
    },
  getEnvironment: () => process.env,
  getExecutablePath: () => process.execPath,
  isInITerm2,
}

function getDefaultSlug(): string {
  const adjectives = ['swift', 'bright', 'calm', 'keen', 'bold']
  const nouns = ['fox', 'owl', 'elm', 'oak', 'ray']
  const adjective = adjectives[Math.floor(Math.random() * adjectives.length)]
  const noun = nouns[Math.floor(Math.random() * nouns.length)]
  const suffix = Math.random().toString(36).slice(2, 6)
  return `${adjective}-${noun}-${suffix}`
}

/** Bind the tmux worktree use case to the production Git, hook, and process APIs. */
export function createTmuxWorktreeFastPathDependencies(
  getHookRuntime: () => WorktreeHookRuntime,
  output: TmuxWorktreeFastPathOutput,
  launcherSystem: TmuxWorktreeLauncherSystem = productionLauncherSystem,
): TmuxWorktreeFastPathDependencies {
  return {
    getPlatform: () => process.platform,
    isTmuxAvailable: () =>
      spawnSync('tmux', ['-V'], { encoding: 'utf-8' }).status === 0,
    getDefaultSlug,
    hasCreateHook: () => getHookRuntime().hasWorktreeCreateHook(),
    createHookWorktree: slug =>
      getHookRuntime().executeWorktreeCreateHook(slug),
    getHookRepositoryName: () =>
      basename(findCanonicalGitRoot(getCwd()) ?? getCwd()),
    findCanonicalGitRoot: () => findCanonicalGitRoot(getCwd()),
    getRepositoryName: repoRoot => basename(repoRoot),
    createOrResumeGitWorktree: async (
      repoRoot,
      slug,
      prNumber,
    ): Promise<TmuxGitWorktreeCreateResult> => {
      const result = await createOrResumeGitWorktree(
        repoRoot,
        worktreePathFor(repoRoot, slug),
        worktreeBranchName(slug),
        prNumber === undefined ? undefined : { prNumber },
      )
      if (result.existed) {
        return { worktreePath: result.worktreePath, existed: true }
      }
      return {
        worktreePath: result.worktreePath,
        baseBranch: result.baseBranch,
        existed: false,
      }
    },
    prepareCreatedGitWorktree: performWorktreePostCreationSetup,
    reportHookWorktree: output.reportHookWorktree,
    reportCreatedWorktree: output.reportCreatedWorktree,
    formatError: errorMessage,
    launchTmux: request =>
      launchTmuxWorktree(request, output.reportITerm2Tip, launcherSystem),
  }
}
