import { basename } from 'path'
import type { WorktreeHookRuntime } from '../application/ports/worktreeHooks.js'
import {
  createAgentWorktree as createAgentWorktreeUseCase,
  removeAgentWorktree as removeAgentWorktreeUseCase,
  type AgentWorktree,
} from '../application/worktree/agentWorktreeLifecycle.js'
import {
  worktreeSessionState,
  type WorktreeSessionState,
} from '../application/worktree/worktreeSessionState.js'
import type { WorktreeSession } from '../domain/worktree/worktreeSession.js'
import { validateWorktreeSlug } from '../domain/worktree/worktreeSlug.js'
import { createProductionStaleAgentWorktreeCleanup } from '../bootstrap/staleAgentWorktreeCleanup.js'
import { createAgentWorktreeLifecycleDependencies } from '../infrastructure/worktree/agentWorktreeLifecycleAdapters.js'
import { createOrResumeGitWorktree } from '../infrastructure/worktree/gitWorktreeRepository.js'
import { performWorktreePostCreationSetup } from '../infrastructure/worktree/worktreePostCreation.js'
import {
  worktreeBranchName,
  worktreePathFor,
} from '../infrastructure/worktree/worktreePaths.js'
import {
  keepWorktree,
  removeWorktreeSession,
} from '../infrastructure/worktree/worktreeSessionLifecycle.js'
import { saveCurrentProjectConfig } from './config.js'
import { getCwd } from './cwd.js'
import { logForDebugging } from './debug.js'
import { findGitRoot, getBranch } from './git.js'
import { getInitialSettings } from './settings/settings.js'

export { validateWorktreeSlug }
export type { WorktreeSession }
export {
  getCurrentWorktreeSession,
  restoreWorktreeSession,
} from '../application/worktree/worktreeSessionState.js'
export {
  createTmuxSessionForWorktree,
  getTmuxInstallInstructions,
  isTmuxAvailable,
  killTmuxSession,
} from '../infrastructure/session/tmuxClient.js'
export { hasWorktreeChanges } from '../infrastructure/worktree/agentWorktreeChangeDetector.js'
export { copyWorktreeIncludeFiles } from '../infrastructure/worktree/worktreePostCreation.js'
export { worktreeBranchName } from '../infrastructure/worktree/worktreePaths.js'
export { keepWorktree }

type WorktreeHookModule = {
  worktreeHookRuntime: WorktreeHookRuntime
}

// Compatibility fallback for callers outside the repository. Internal
// composition passes the runtime explicitly.
function resolveWorktreeHookRuntime(
  runtime?: WorktreeHookRuntime,
): WorktreeHookRuntime {
  if (runtime) return runtime
  /* eslint-disable-next-line @typescript-eslint/no-require-imports */
  return (require('./hooks.js') as WorktreeHookModule).worktreeHookRuntime
}

export function generateTmuxSessionName(
  repoPath: string,
  branch: string,
): string {
  const repoName = basename(repoPath)
  const combined = `${repoName}_${branch}`
  return combined.replace(/[/.]/g, '_')
}

function getOrCreateWorktree(
  repoRoot: string,
  slug: string,
  options?: { prNumber?: number },
) {
  return createOrResumeGitWorktree(
    repoRoot,
    worktreePathFor(repoRoot, slug),
    worktreeBranchName(slug),
    options,
  )
}

/**
 * Parses a PR reference from a string.
 * Accepts GitHub-style PR URLs (e.g., https://github.com/owner/repo/pull/123,
 * or GHE equivalents like https://ghe.example.com/owner/repo/pull/123)
 * or `#N` format (e.g., #123).
 * Returns the PR number or null if the string is not a recognized PR reference.
 */
export { parsePRReference } from '../domain/worktree/worktreeReference.js'

export async function createWorktreeForSession(
  sessionId: string,
  slug: string,
  tmuxSessionName?: string,
  options?: { prNumber?: number },
  hookRuntime?: WorktreeHookRuntime,
  sessionState: WorktreeSessionState = worktreeSessionState,
): Promise<WorktreeSession> {
  // Must run before the hook branch below — hooks receive the raw slug as an
  // argument, and the git branch builds a path from it via path.join.
  validateWorktreeSlug(slug)

  const originalCwd = getCwd()

  // Try hook-based worktree creation first (allows user-configured VCS)
  const hooks = resolveWorktreeHookRuntime(hookRuntime)
  let session: WorktreeSession
  if (hooks.hasWorktreeCreateHook()) {
    const hookResult = await hooks.executeWorktreeCreateHook(slug)
    logForDebugging(
      `Created hook-based worktree at: ${hookResult.worktreePath}`,
    )

    session = {
      originalCwd,
      worktreePath: hookResult.worktreePath,
      worktreeName: slug,
      sessionId,
      tmuxSessionName,
      hookBased: true,
    }
  } else {
    // Fall back to git worktree
    const gitRoot = findGitRoot(getCwd())
    if (!gitRoot) {
      throw new Error(
        'Cannot create a worktree: not in a git repository and no WorktreeCreate hooks are configured. ' +
          'Configure WorktreeCreate/WorktreeRemove hooks in settings.json to use worktree isolation with other VCS systems.',
      )
    }

    const originalBranch = await getBranch()

    const createStart = Date.now()
    const { worktreePath, worktreeBranch, headCommit, existed } =
      await getOrCreateWorktree(gitRoot, slug, options)

    let creationDurationMs: number | undefined
    if (existed) {
      logForDebugging(`Resuming existing worktree at: ${worktreePath}`)
    } else {
      logForDebugging(
        `Created worktree at: ${worktreePath} on branch: ${worktreeBranch}`,
      )
      await performWorktreePostCreationSetup(gitRoot, worktreePath)
      creationDurationMs = Date.now() - createStart
    }

    session = {
      originalCwd,
      worktreePath,
      worktreeName: slug,
      worktreeBranch,
      originalBranch,
      originalHeadCommit: headCommit,
      sessionId,
      tmuxSessionName,
      creationDurationMs,
      usedSparsePaths:
        (getInitialSettings().worktree?.sparsePaths?.length ?? 0) > 0,
    }
  }

  sessionState.setCurrent(session)

  // Save to project config for persistence
  saveCurrentProjectConfig(current => ({
    ...current,
    activeWorktreeSession: session,
  }))

  return session
}

/** Compatibility adapter for callers that omit the composed hook runtime. */
export async function cleanupWorktree(
  hookRuntime?: WorktreeHookRuntime,
  sessionState: WorktreeSessionState = worktreeSessionState,
): Promise<void> {
  await removeWorktreeSession(
    path =>
      resolveWorktreeHookRuntime(hookRuntime).executeWorktreeRemoveHook(path),
    sessionState,
  )
}

/**
 * Create a lightweight worktree for a subagent.
 * Reuses Git creation and post-creation setup but does NOT touch
 * user session state, process cwd, or project config.
 * Falls back to hook-based creation if not in a git repository.
 */
export async function createAgentWorktree(
  slug: string,
  hookRuntime?: WorktreeHookRuntime,
): Promise<AgentWorktree> {
  return createAgentWorktreeUseCase(
    createAgentWorktreeLifecycleDependencies(() =>
      resolveWorktreeHookRuntime(hookRuntime),
    ),
    slug,
  )
}

/**
 * Remove a worktree created by createAgentWorktree.
 * For git-based worktrees, removes the worktree directory and deletes the temporary branch.
 * For hook-based worktrees, delegates to the WorktreeRemove hook.
 * Must be called with the main repo's git root (for git worktrees), not the worktree path,
 * since the worktree directory is deleted during this operation.
 */
export async function removeAgentWorktree(
  worktreePath: string,
  worktreeBranch?: string,
  gitRoot?: string,
  hookBased?: boolean,
  hookRuntime?: WorktreeHookRuntime,
): Promise<boolean> {
  return removeAgentWorktreeUseCase(
    createAgentWorktreeLifecycleDependencies(() =>
      resolveWorktreeHookRuntime(hookRuntime),
    ),
    { worktreePath, worktreeBranch, gitRoot, hookBased },
  )
}

/**
 * Remove stale agent/workflow worktrees older than cutoffDate.
 *
 * Safety:
 * - Only touches slugs matching ephemeral patterns (never user-named worktrees)
 * - Skips the current session's worktree
 * - Fail-closed: skips if git status fails or shows tracked changes
 *   (-uno: untracked files in a 30-day-old crashed agent worktree are build
 *   artifacts; skipping the untracked scan is 5-10× faster on large repos)
 * - Fail-closed: skips if any commits aren't reachable from a remote
 *
 * `git worktree remove --force` handles both the directory and git's internal
 * worktree tracking. If git doesn't recognize the path as a worktree (orphaned
 * dir), it's left in place — a later readdir finding it stale again is harmless.
 */
export async function cleanupStaleAgentWorktrees(
  cutoffDate: Date,
  sessionState: WorktreeSessionState = worktreeSessionState,
): Promise<number> {
  return createProductionStaleAgentWorktreeCleanup(sessionState).cleanup(
    cutoffDate,
  )
}

/** Compatibility facade for the early `--worktree --tmux` entry point. */
export async function execIntoTmuxWorktree(
  args: string[],
  hookRuntime?: WorktreeHookRuntime,
): Promise<{
  handled: boolean
  error?: string
}> {
  const [argumentsModule, bootstrapModule, outputModule] = await Promise.all([
    import('../presentation/worktree/tmuxWorktreeArguments.js'),
    import('../bootstrap/tmuxWorktreeFastPath.js'),
    import('../presentation/worktree/tmuxWorktreeOutput.js'),
  ])
  const useCase = bootstrapModule.composeTmuxWorktreeFastPath(
    () => resolveWorktreeHookRuntime(hookRuntime),
    {
      reportHookWorktree: outputModule.showHookWorktreeMessage,
      reportCreatedWorktree: outputModule.showCreatedWorktreeMessage,
      reportITerm2Tip: outputModule.showITerm2TmuxTip,
    },
  )
  return useCase.execute(argumentsModule.parseTmuxWorktreeArguments(args))
}
