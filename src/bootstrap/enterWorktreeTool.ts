import {
  createMidSessionWorktreeEntryUseCase,
  type MidSessionWorktreeEntryDependencies,
} from '../application/worktree/enterMidSessionWorktree.js'
import {
  getCurrentWorktreeSession,
  worktreeSessionState,
} from '../application/worktree/worktreeSessionState.js'
import { clearSystemPromptSections } from '../constants/systemPromptSections.js'
import { createMidSessionWorktreeEntryInfrastructure } from '../infrastructure/worktree/midSessionWorktreeEntryAdapters.js'
import { createEnterWorktreeTool } from '../presentation/worktree/EnterWorktreeTool.js'
import { logEvent } from '../services/analytics/index.js'
import { clearMemoryFileCaches } from '../utils/claudemd.js'
import { getCwd, setCwd } from '../utils/cwd.js'
import { findCanonicalGitRoot } from '../utils/git.js'
import { worktreeHookRuntime } from './worktreeHooks.js'
import { getPlanSlug, getPlansDirectory } from '../utils/plans.js'
import { saveWorktreeState } from '../utils/sessionStorage.js'
import { composeWorktreeSessionCreation } from './worktreeSessionCreation.js'
import { getSessionId, setOriginalCwd } from './state.js'

/** Bind the EnterWorktree presentation contract to its complete runtime. */
export function composeEnterWorktreeTool(
  dependencies: MidSessionWorktreeEntryDependencies,
) {
  return createEnterWorktreeTool(
    createMidSessionWorktreeEntryUseCase(dependencies),
  )
}

const worktreeSessionCreation = composeWorktreeSessionCreation(
  () => worktreeHookRuntime,
  worktreeSessionState,
)

const midSessionWorktreeEntryInfrastructure =
  createMidSessionWorktreeEntryInfrastructure({
    getCurrentSession: getCurrentWorktreeSession,
    getCwd,
    findCanonicalGitRoot,
    changeProcessCwd: cwd => process.chdir(cwd),
    setCwd,
    getDefaultSlug: getPlanSlug,
    getSessionId,
    createWorktree: (sessionId, slug) =>
      worktreeSessionCreation.create({ sessionId, slug }),
    setOriginalCwd,
    persistSession: session => saveWorktreeState(session),
    clearSystemPromptSections,
    clearMemoryFileCaches,
    clearPlansCache: () => getPlansDirectory.cache.clear?.(),
    logCreatedEvent: logEvent,
  })

export const EnterWorktreeTool = composeEnterWorktreeTool(
  midSessionWorktreeEntryInfrastructure,
)
