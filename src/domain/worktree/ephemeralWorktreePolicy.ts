/**
 * Exact slug shapes owned by features whose worktrees are safe to consider for
 * automatic stale cleanup. User-named worktrees must never match this policy.
 */
const EPHEMERAL_WORKTREE_PATTERNS = [
  // AgentTool: `agent-${earlyAgentId.slice(0, 8)}`.
  /^agent-a[0-9a-f]{7}$/,
  // WorkflowTool: `wf_${randomUUID().slice(0, 12)}-${index}`.
  /^wf_[0-9a-f]{8}-[0-9a-f]{3}-\d+$/,
  // Legacy workflow worktrees created before run IDs were added.
  /^wf-\d+$/,
  // Bridge: `bridge-${safeFilenameId(sessionId)}`.
  /^bridge-[A-Za-z0-9_]+(-[A-Za-z0-9_]+)*$/,
  // Template jobs: `job-${templateName}-${randomUUID().slice(0, 8)}`.
  /^job-[a-zA-Z0-9._-]{1,55}-[0-9a-f]{8}$/,
]

export function isEphemeralWorktreeSlug(slug: string): boolean {
  return EPHEMERAL_WORKTREE_PATTERNS.some(pattern => pattern.test(slug))
}
