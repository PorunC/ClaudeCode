import { logForDebugging } from '../../utils/debug.js'
import { isFsInaccessible } from '../../utils/errors.js'
import { detectEncodingForResolvedPath } from '../../utils/fileRead.js'
import {
  getFsImplementation,
  safeResolvePath,
} from '../../utils/fsOperations.js'
import { logError } from '../../utils/log.js'

/** Detect file encoding while preserving the established utf8 error fallback. */
export function detectFileEncoding(filePath: string): BufferEncoding {
  try {
    const fs = getFsImplementation()
    const { resolvedPath } = safeResolvePath(fs, filePath)
    return detectEncodingForResolvedPath(resolvedPath)
  } catch (error) {
    if (isFsInaccessible(error)) {
      logForDebugging(
        `detectFileEncoding failed for expected reason: ${error.code}`,
        { level: 'debug' },
      )
    } else {
      logError(error)
    }
    return 'utf8'
  }
}
