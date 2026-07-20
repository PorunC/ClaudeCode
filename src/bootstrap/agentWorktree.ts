import {
  createAgentWorktreeLifecycle,
  type AgentWorktreeLifecycle,
} from '../application/worktree/agentWorktreeLifecycle.js'
import type { WorktreeHookRuntime } from '../application/ports/worktreeHooks.js'
import { createAgentWorktreeLifecycleDependencies } from '../infrastructure/worktree/agentWorktreeLifecycleAdapters.js'

/** Bind agent worktree orchestration to its production hook and Git adapters. */
export function composeAgentWorktreeLifecycle(
  hookRuntime: WorktreeHookRuntime,
): AgentWorktreeLifecycle {
  return createAgentWorktreeLifecycle(
    createAgentWorktreeLifecycleDependencies(() => hookRuntime),
  )
}
