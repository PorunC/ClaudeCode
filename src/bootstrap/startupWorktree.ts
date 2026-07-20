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
import { generateTmuxSessionName } from '../infrastructure/session/tmuxSessionName.js'
import { logEvent } from '../services/analytics/index.js'
import { clearMemoryFileCaches } from '../utils/claudemd.js'
import { getCwd, setCwd } from '../utils/cwd.js'
import { logForDiagnosticsNoPII } from '../utils/diagLogs.js'
import { findCanonicalGitRoot, findGitRoot, getIsGit } from '../utils/git.js'
import { worktreeHookRuntime } from './worktreeHooks.js'
import { updateHooksConfigSnapshot } from '../utils/hooks/hooksConfigSnapshot.js'
import { getPlanSlug } from '../utils/plans.js'
import { saveWorktreeState } from '../utils/sessionStorage.js'
import { worktreeBranchName } from '../infrastructure/worktree/worktreePaths.js'
import {
  getSessionId,
  setOriginalCwd,
  setProjectRoot,
} from './state.js'
import { composeWorktreeSessionCreation } from './worktreeSessionCreation.js'

/** Bind startup worktree orchestration to its runtime system. */
export function composeStartupWorktreeUseCase(
  system: StartupWorktreeSystem,
): StartupWorktreeUseCase {
  return createStartupWorktreeUseCase(
    createStartupWorktreeInfrastructure(system),
  )
}

const worktreeSessionCreation = composeWorktreeSessionCreation(
  () => worktreeHookRuntime,
  worktreeSessionState,
)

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
  createWorktree: (sessionId, slug, tmuxSessionName, options) =>
    worktreeSessionCreation.create({
      sessionId,
      slug,
      tmuxSessionName,
      prNumber: options?.prNumber,
    }),
  logCreatedEvent: logEvent,
  createTmuxSession: createTmuxSessionForWorktree,
  setOriginalCwd,
  setProjectRoot,
  persistSession: session => saveWorktreeState(session),
  clearMemoryFileCaches,
  refreshHooksConfig: updateHooksConfigSnapshot,
})
