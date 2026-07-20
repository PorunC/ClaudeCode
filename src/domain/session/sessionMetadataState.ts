import type { PersistedWorktreeSession } from '../../types/logs.js'

export type SessionMetadataState = {
  lastPrompt?: string
  customTitle?: string
  tag?: string
  agentName?: string
  agentColor?: string
  agentSetting?: string
  mode?: 'coordinator' | 'normal'
  /** undefined = untouched, null = exited, object = active worktree. */
  worktreeSession?: PersistedWorktreeSession | null
  prNumber?: number
  prUrl?: string
  prRepository?: string
}

export type RestoredSessionMetadata = Omit<
  SessionMetadataState,
  'lastPrompt'
>

/** Merge resumed metadata while preserving startup title precedence. */
export function mergeRestoredSessionMetadata(
  current: Readonly<SessionMetadataState>,
  restored: Readonly<RestoredSessionMetadata>,
): SessionMetadataState {
  const next = { ...current }

  if (restored.customTitle) next.customTitle ??= restored.customTitle
  if (restored.tag !== undefined) next.tag = restored.tag || undefined
  if (restored.agentName) next.agentName = restored.agentName
  if (restored.agentColor) next.agentColor = restored.agentColor
  if (restored.agentSetting) next.agentSetting = restored.agentSetting
  if (restored.mode) next.mode = restored.mode
  if (restored.worktreeSession !== undefined) {
    next.worktreeSession = restored.worktreeSession
  }
  if (restored.prNumber !== undefined) next.prNumber = restored.prNumber
  if (restored.prUrl) next.prUrl = restored.prUrl
  if (restored.prRepository) next.prRepository = restored.prRepository

  return next
}
