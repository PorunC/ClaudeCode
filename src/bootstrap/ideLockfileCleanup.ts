import { createCleanupStaleIdeLockfilesUseCase } from '../application/ide/cleanupStaleLockfiles.js'
import {
  checkIdeConnection,
  resolveIdeConnectionHost,
} from '../infrastructure/ide/connectionProbe.js'
import {
  getSortedIdeLockfiles,
  readIdeLockfile,
} from '../infrastructure/ide/lockfileStorage.js'
import { getFsImplementation } from '../infrastructure/filesystem/fsProvider.js'
import { isProcessRunning } from '../infrastructure/process/processLiveness.js'
import { logError } from '../utils/log.js'
import { getPlatform } from '../utils/platform.js'

export const cleanupStaleIdeLockfiles =
  createCleanupStaleIdeLockfilesUseCase({
    listLockfiles: getSortedIdeLockfiles,
    readLockfile: readIdeLockfile,
    resolveHost: resolveIdeConnectionHost,
    isProcessRunning,
    isWsl: () => getPlatform() === 'wsl',
    isConnectionResponding: checkIdeConnection,
    removeLockfile: path => getFsImplementation().unlink(path),
    reportError: logError,
  })
