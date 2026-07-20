import memoize from 'lodash-es/memoize.js'
import { join } from 'path'
import {
  getProjectDir as resolveProjectDir,
  getProjectsDir,
} from '../../utils/sessionStoragePortable.js'

export { getProjectsDir }

/** Resolve CLI project directories once per cwd, preserving legacy caching. */
export const getProjectDir = memoize(resolveProjectDir)

export type SessionTranscriptPathDependencies = {
  getCurrentSessionId(): string
  getSessionProjectDir(): string | null
  getOriginalCwd(): string
  getProjectDir(cwd: string): string
}

export type SessionTranscriptPaths = {
  getTranscriptPath(): string
  getTranscriptPathForSession(sessionId: string): string
}

/** Bind transcript paths to live session-state readers. */
export function createSessionTranscriptPaths(
  dependencies: SessionTranscriptPathDependencies,
): SessionTranscriptPaths {
  const getTranscriptPath = (): string => {
    const projectDir =
      dependencies.getSessionProjectDir() ??
      dependencies.getProjectDir(dependencies.getOriginalCwd())
    return join(projectDir, `${dependencies.getCurrentSessionId()}.jsonl`)
  }

  // Current sessions honor the directory captured by resume/branch. For any
  // other ID, no ID-to-directory map exists, so preserve the original-cwd
  // fallback used by the legacy storage facade.
  const getTranscriptPathForSession = (sessionId: string): string => {
    if (sessionId === dependencies.getCurrentSessionId()) {
      return getTranscriptPath()
    }
    const projectDir = dependencies.getProjectDir(dependencies.getOriginalCwd())
    return join(projectDir, `${sessionId}.jsonl`)
  }

  return { getTranscriptPath, getTranscriptPathForSession }
}
