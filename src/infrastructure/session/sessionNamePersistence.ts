import type { UUID } from 'crypto'
import type { SessionRenameTarget } from '../../application/session/renameSession.js'
import {
  getTranscriptPath,
  saveAgentName,
  saveCustomTitle,
} from '../../utils/sessionStorage.js'

export function getCurrentSessionTranscriptPath(): string {
  return getTranscriptPath()
}

export function persistCustomSessionTitle(
  target: SessionRenameTarget,
  name: string,
): Promise<void> {
  return saveCustomTitle(
    target.sessionId as UUID,
    name,
    target.transcriptPath,
  )
}

export function persistSessionAgentName(
  target: SessionRenameTarget,
  name: string,
): Promise<void> {
  return saveAgentName(target.sessionId as UUID, name, target.transcriptPath)
}
