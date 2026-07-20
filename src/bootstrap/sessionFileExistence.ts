import { getOriginalCwd } from './state.js'
import { getFsImplementation } from '../infrastructure/filesystem/fsProvider.js'
import {
  doesSessionFileExist,
  type SessionFileExistenceDependencies,
} from '../infrastructure/session/sessionFileExistence.js'
import { getProjectDir } from '../infrastructure/session/sessionPaths.js'

const dependencies: SessionFileExistenceDependencies = {
  getOriginalCwd,
  getProjectDir,
  getFileSystem: getFsImplementation,
}

/** Production session-file lookup for startup and shutdown composition. */
export function sessionIdExists(sessionId: string): boolean {
  return doesSessionFileExist(dependencies, sessionId)
}
