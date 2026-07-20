import type { UUID } from 'crypto'
import type { Entry, PersistedWorktreeSession } from '../../types/logs.js'

export type SessionMetadataSnapshot = {
  lastPrompt?: string
  customTitle?: string
  tag?: string
  agentName?: string
  agentColor?: string
  agentSetting?: string
  mode?: 'coordinator' | 'normal'
  worktreeSession?: PersistedWorktreeSession | null
  prNumber?: number
  prUrl?: string
  prRepository?: string
}

type ReappendableMetadataEntry = Extract<
  Entry,
  {
    type:
      | 'last-prompt'
      | 'custom-title'
      | 'tag'
      | 'agent-name'
      | 'agent-color'
      | 'agent-setting'
      | 'mode'
      | 'worktree-state'
  }
>

type PrLinkEntry = Extract<Entry, { type: 'pr-link' }>

export type SessionMetadataEntryDraft =
  | ReappendableMetadataEntry
  | Omit<PrLinkEntry, 'timestamp'>

/**
 * Project cached metadata into the established transcript append order.
 * PR links remain drafts so Infrastructure reads the clock at append time.
 */
export function projectSessionMetadataEntries(
  sessionId: UUID,
  metadata: Readonly<SessionMetadataSnapshot>,
): SessionMetadataEntryDraft[] {
  const entries: SessionMetadataEntryDraft[] = []

  // Keep last-prompt first so title, tag, and agent metadata land closer to EOF
  // for bounded tail readers.
  if (metadata.lastPrompt) {
    entries.push({ type: 'last-prompt', lastPrompt: metadata.lastPrompt, sessionId })
  }
  if (metadata.customTitle) {
    entries.push({
      type: 'custom-title',
      customTitle: metadata.customTitle,
      sessionId,
    })
  }
  if (metadata.tag) {
    entries.push({ type: 'tag', tag: metadata.tag, sessionId })
  }
  if (metadata.agentName) {
    entries.push({ type: 'agent-name', agentName: metadata.agentName, sessionId })
  }
  if (metadata.agentColor) {
    entries.push({
      type: 'agent-color',
      agentColor: metadata.agentColor,
      sessionId,
    })
  }
  if (metadata.agentSetting) {
    entries.push({
      type: 'agent-setting',
      agentSetting: metadata.agentSetting,
      sessionId,
    })
  }
  if (metadata.mode) {
    entries.push({ type: 'mode', mode: metadata.mode, sessionId })
  }
  if (metadata.worktreeSession !== undefined) {
    entries.push({
      type: 'worktree-state',
      worktreeSession: metadata.worktreeSession,
      sessionId,
    })
  }
  if (
    metadata.prNumber !== undefined &&
    metadata.prUrl &&
    metadata.prRepository
  ) {
    entries.push({
      type: 'pr-link',
      sessionId,
      prNumber: metadata.prNumber,
      prUrl: metadata.prUrl,
      prRepository: metadata.prRepository,
    })
  }

  return entries
}
