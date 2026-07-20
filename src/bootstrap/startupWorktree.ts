import {
  createStartupWorktreeUseCase,
  type StartupWorktreeUseCase,
} from '../application/worktree/enterStartupWorktree.js'
import { worktreeSessionState } from '../application/worktree/worktreeSessionState.js'
import {
  createStartupWorktreeInfrastructure,
  type StartupWorktreeSystem,
} from '../infrastructure/worktree/startupWorktreeAdapters.js'
import { createTmuxSessionForWorktree } from '../infrastructure/session/tmuxClient.js'
import { logEvent } from '../services/analytics/index.js'
import { clearMemoryFileCaches } from '../utils/claudemd.js'
import { getCwd, setCwd } from '../utils/cwd.js'
import { logForDiagnosticsNoPII } from '../utils/diagLogs.js'
import { findCanonicalGitRoot, findGitRoot, getIsGit } from '../utils/git.js'
import { worktreeHookRuntime } from '../utils/hooks.js'
import { updateHooksConfigSnapshot } from '../utils/hooks/hooksConfigSnapshot.js'
import { getPlanSlug } from '../utils/plans.js'
import { saveWorktreeState } from '../utils/sessionStorage.js'
import {
  createWorktreeForSession,
  generateTmuxSessionName,
  worktreeBranchName,
} from '../utils/worktree.js'
import {
  getSessionId,
  setOriginalCwd,
  setProjectRoot,
} from './state.js'

/** Bind startup worktree orchestration to its runtime system. */
export function composeStartupWorktreeUseCase(
  system: StartupWorktreeSystem,
): StartupWorktreeUseCase {
  return createStartupWorktreeUseCase(
    createStartupWorktreeInfrastructure(system),
  )
}

export const startupWorktreeUseCase = composeStartupWorktreeUseCase({
  hasCreateHook: () => worktreeHookRuntime.hasWorktreeCreateHook(),
  isGit: getIsGit,
  getDefaultSlug: getPlanSlug,
  getCwd,
  findCanonicalGitRoot,
  findGitRoot,
  reportResolvedToMainRepo: () =>
    logForDiagnosticsNoPII('info', 'worktree_resolved_to_main_repo'),
  changeProcessCwd: cwd => process.chdir(cwd),
  setCwd,
  generateTmuxSessionName,
  worktreeBranchName,
  getSessionId,
  // Pass process dependencies explicitly so compatibility fallbacks are not
  // part of the production composition path.
  createWorktree: (sessionId, slug, tmuxSessionName, options) =>
    createWorktreeForSession(
      sessionId,
      slug,
      tmuxSessionName,
      options,
      worktreeHookRuntime,
      worktreeSessionState,
    ),
  logCreatedEvent: logEvent,
  createTmuxSession: createTmuxSessionForWorktree,
  setOriginalCwd,
  setProjectRoot,
  persistSession: session => saveWorktreeState(session),
  clearMemoryFileCaches,
  refreshHooksConfig: updateHooksConfigSnapshot,
})
