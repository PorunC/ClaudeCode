import {
  createMidSessionWorktreeExitUseCase,
  type MidSessionWorktreeExitDependencies,
} from '../application/worktree/exitMidSessionWorktree.js'
import {
  getCurrentWorktreeSession,
  worktreeSessionState,
} from '../application/worktree/worktreeSessionState.js'
import { clearSystemPromptSections } from '../constants/systemPromptSections.js'
import { killTmuxSession } from '../infrastructure/session/tmuxClient.js'
import { createMidSessionWorktreeExitInfrastructure } from '../infrastructure/worktree/midSessionWorktreeExitAdapters.js'
import {
  keepWorktree,
  removeWorktreeSession,
} from '../infrastructure/worktree/worktreeSessionLifecycle.js'
import { createExitWorktreeTool } from '../presentation/worktree/ExitWorktreeTool.js'
import { logEvent } from '../services/analytics/index.js'
import { clearMemoryFileCaches } from '../utils/claudemd.js'
import { setCwd } from '../utils/cwd.js'
import { execFileNoThrow } from '../utils/execFileNoThrow.js'
import { worktreeHookRuntime } from './worktreeHooks.js'
import { updateHooksConfigSnapshot } from '../utils/hooks/hooksConfigSnapshot.js'
import { getPlansDirectory } from '../utils/plans.js'
import { saveWorktreeState } from '../utils/sessionStorage.js'
import {
  getOriginalCwd,
  getProjectRoot,
  setOriginalCwd,
  setProjectRoot,
} from './state.js'

/** Bind the ExitWorktree presentation contract to its complete runtime. */
export function composeExitWorktreeTool(
  dependencies: MidSessionWorktreeExitDependencies,
) {
  return createExitWorktreeTool(
    createMidSessionWorktreeExitUseCase(dependencies),
  )
}

const midSessionWorktreeExitInfrastructure =
  createMidSessionWorktreeExitInfrastructure({
    getCurrentSession: getCurrentWorktreeSession,
    execute: (command, args) => execFileNoThrow(command, args),
    keepWorktree: () => keepWorktree(worktreeSessionState),
    removeWorktree: () =>
      removeWorktreeSession(
        path => worktreeHookRuntime.executeWorktreeRemoveHook(path),
        worktreeSessionState,
      ),
    terminateTmux: killTmuxSession,
    setCwd,
    refreshHooksConfig: updateHooksConfigSnapshot,
    clearPersistedWorktree: () => saveWorktreeState(null),
    clearSystemPromptSections,
    clearMemoryFileCaches,
    clearPlansCache: () => getPlansDirectory.cache.clear?.(),
    logExitEvent: logEvent,
  })

export const ExitWorktreeTool = composeExitWorktreeTool({
  ...midSessionWorktreeExitInfrastructure,
  getOriginalCwd,
  getProjectRoot,
  setOriginalCwd,
  setProjectRoot,
})
