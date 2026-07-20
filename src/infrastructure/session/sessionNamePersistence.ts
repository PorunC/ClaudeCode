import type { UUID } from 'crypto'
import type { StoredSessionTitleTarget } from '../../application/session/renameStoredSession.js'
import type { SessionNamePersistenceTarget } from '../../application/session/sessionNamePersistence.js'
import type { SessionId } from '../../domain/conversation/ids.js'
import {
  getCurrentSessionTitle,
  getTranscriptPath,
  saveAgentName,
  saveCustomTitle,
} from '../../utils/sessionStorage.js'

export type SessionNameSource = 'user' | 'auto'

export type SessionNamePersistenceDependencies = {
  getCurrentTitle: typeof getCurrentSessionTitle
  getTranscriptPath: typeof getTranscriptPath
  saveCustomTitle: typeof saveCustomTitle
  saveAgentName: typeof saveAgentName
}

const defaultDependencies: SessionNamePersistenceDependencies = {
  getCurrentTitle: getCurrentSessionTitle,
  getTranscriptPath,
  saveCustomTitle,
  saveAgentName,
}

export function getCurrentSessionTranscriptPath(
  dependencies: SessionNamePersistenceDependencies = defaultDependencies,
): string {
  return dependencies.getTranscriptPath()
}

export function getStoredSessionTitle(
  sessionId: string,
  dependencies: SessionNamePersistenceDependencies = defaultDependencies,
): string | undefined {
  return dependencies.getCurrentTitle(sessionId as SessionId)
}

export function persistCustomSessionTitle(
  target: SessionNamePersistenceTarget,
  name: string,
  source: SessionNameSource = 'user',
  dependencies: SessionNamePersistenceDependencies = defaultDependencies,
): Promise<void> {
  return dependencies.saveCustomTitle(
    target.sessionId as UUID,
    name,
    target.transcriptPath,
    source,
  )
}

export function persistStoredSessionTitle(
  target: StoredSessionTitleTarget & { sessionId: string },
  name: string,
  dependencies: SessionNamePersistenceDependencies = defaultDependencies,
): Promise<void> {
  return dependencies.saveCustomTitle(
    target.sessionId as UUID,
    name,
    target.transcriptPath,
    'user',
  )
}

export function persistSessionAgentName(
  target: SessionNamePersistenceTarget,
  name: string,
  source: SessionNameSource = 'user',
  dependencies: SessionNamePersistenceDependencies = defaultDependencies,
): Promise<void> {
  return dependencies.saveAgentName(
    target.sessionId as UUID,
    name,
    target.transcriptPath,
    source,
  )
}
