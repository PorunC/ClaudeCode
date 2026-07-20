import type { UUID } from 'crypto'
import {
  getCurrentSessionTag,
  getTranscriptPath,
  saveAgentColor,
  saveTag,
} from '../../utils/sessionStorage.js'

export type SessionMetadataCommandStorageDependencies = {
  getCurrentSessionTag(sessionId: UUID): string | undefined
  getTranscriptPath(): string
  saveTag(sessionId: UUID, tag: string, fullPath?: string): Promise<void>
  saveAgentColor(
    sessionId: UUID,
    color: string,
    fullPath?: string,
  ): Promise<void>
}

const defaultDependencies: SessionMetadataCommandStorageDependencies = {
  getCurrentSessionTag,
  getTranscriptPath,
  saveTag,
  saveAgentColor,
}

export function getStoredSessionTag(
  sessionId: string,
  dependencies: SessionMetadataCommandStorageDependencies = defaultDependencies,
): string | undefined {
  return dependencies.getCurrentSessionTag(sessionId as UUID)
}

export function persistSessionTag(
  sessionId: string,
  tag: string,
  dependencies: SessionMetadataCommandStorageDependencies = defaultDependencies,
): Promise<void> {
  const fullPath = dependencies.getTranscriptPath()
  return dependencies.saveTag(sessionId as UUID, tag, fullPath)
}

export function persistSessionColor(
  sessionId: string,
  color: string,
  dependencies: SessionMetadataCommandStorageDependencies = defaultDependencies,
): Promise<void> {
  const fullPath = dependencies.getTranscriptPath()
  return dependencies.saveAgentColor(sessionId as UUID, color, fullPath)
}
