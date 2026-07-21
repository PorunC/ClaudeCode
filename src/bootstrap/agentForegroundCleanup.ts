import {
  cleanupForegroundAgent,
  type CleanupForegroundAgentInput,
} from '../application/agents/cleanupForegroundAgent.js'
import { clearDumpState } from './dumpPrompts.js'
import { clearInvokedSkillsForAgent } from './state.js'
import type { AppState } from '../state/AppStateStore.js'
import { getProgressUpdate } from '../tasks/LocalAgentTask/LocalAgentTask.js'
import {
  unregisterAgentForeground,
  type ProgressTracker,
} from '../tasks/LocalAgentTask/LocalAgentTask.js'
import { enqueueSdkEvent } from '../utils/sdkEventQueue.js'
import type { ToolUseContext } from '../Tool.js'
import type { AgentWorktreeCleanup } from '../application/agents/cleanupAgentWorktree.js'

export type ComposedForegroundAgentCleanupInput = Omit<
  CleanupForegroundAgentInput<AppState, ProgressTracker>,
  'rootSetAppState' | 'dependencies'
> & {
  toolUseContext: ToolUseContext
  rootSetAppState: (update: (previous: AppState) => AppState) => void
  stopSummarization?: () => void
  cancelAutoBackground?: () => void
  cleanupWorktree: AgentWorktreeCleanup
}

/** Bind foreground cleanup to the established task, state, and SDK adapters. */
export function cleanupComposedForegroundAgent(
  input: ComposedForegroundAgentCleanupInput,
) {
  return cleanupForegroundAgent({
    ...input,
    dependencies: {
      clearToolUi: () => input.toolUseContext.setToolJSX?.(null),
      stopSummarization: () => input.stopSummarization?.(),
      unregisterForeground: unregisterAgentForeground,
      getProgressUpdate,
      enqueueSdkEvent,
      clearAgentSkills: clearInvokedSkillsForAgent,
      clearAgentDump: clearDumpState,
      cancelAutoBackground: () => input.cancelAutoBackground?.(),
      now: Date.now,
      cleanupWorktree: input.cleanupWorktree,
    },
  })
}
