import memoize from 'lodash-es/memoize.js'
import {
  getProjectDir as resolveProjectDir,
  getProjectsDir,
} from '../../utils/sessionStoragePortable.js'

export { getProjectsDir }

/** Resolve CLI project directories once per cwd, preserving legacy caching. */
export const getProjectDir = memoize(resolveProjectDir)
