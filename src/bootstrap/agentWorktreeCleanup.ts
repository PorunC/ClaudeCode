import {
  createAgentWorktreeCleanup,
  type AgentWorktreeCleanup,
} from '../application/agents/cleanupAgentWorktree.js'
import type {
  AgentWorktree,
  AgentWorktreeLifecycle,
} from '../application/worktree/agentWorktreeLifecycle.js'
import { asAgentId } from '../types/ids.js'
import { logForDebugging } from '../utils/debug.js'
import { writeAgentMetadata } from '../utils/sessionStorage.js'

export type AgentWorktreeCleanupCompositionInput = {
  worktree: AgentWorktree | null
  agentId: string
  agentType: string
  description: string
}

/** Bind agent cleanup policy to the production lifecycle and metadata ports. */
export function composeAgentWorktreeCleanup(
  lifecycle: AgentWorktreeLifecycle,
  input: AgentWorktreeCleanupCompositionInput,
): AgentWorktreeCleanup {
  return createAgentWorktreeCleanup(
    {
      hasChanges: lifecycle.hasChanges,
      remove: lifecycle.remove,
      clearMetadata: () =>
        writeAgentMetadata(asAgentId(input.agentId), {
          agentType: input.agentType,
          description: input.description,
        }),
      report: logForDebugging,
    },
    input.worktree,
  )
}
