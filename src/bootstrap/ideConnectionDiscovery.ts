import { resolve, sep as pathSeparator } from 'path'
import {
  createDetectIDEsUseCase,
  createFindAvailableIDEUseCase,
} from '../application/ide/discoverIdeConnections.js'
import { resolveIdeConnectionHost } from '../infrastructure/ide/connectionProbe.js'
import {
  getSortedIdeLockfiles,
  readIdeLockfile,
} from '../infrastructure/ide/lockfileStorage.js'
import { isProcessRunning } from '../infrastructure/process/processLiveness.js'
import { createAbortController } from '../utils/abortController.js'
import { envDynamic } from '../utils/envDynamic.js'
import { isEnvTruthy } from '../utils/envUtils.js'
import { getAncestorPidsAsync } from '../utils/genericProcessUtils.js'
import {
  checkWSLDistroMatch,
  WindowsToWSLConverter,
} from '../utils/idePathConversion.js'
import { logError } from '../utils/log.js'
import { getPlatform } from '../utils/platform.js'
import { sleep } from '../utils/sleep.js'
import { cleanupStaleIdeLockfiles } from './ideLockfileCleanup.js'
import { isSupportedTerminal } from './ideTerminal.js'
import { getIsScrollDraining, getOriginalCwd } from './state.js'

export const detectIDEs = createDetectIDEsUseCase({
  getSsePort: () => process.env.CLAUDE_CODE_SSE_PORT,
  getOriginalCwd,
  listLockfiles: getSortedIdeLockfiles,
  readLockfile: readIdeLockfile,
  getPlatform,
  shouldSkipValidityCheck: () =>
    isEnvTruthy(process.env.CLAUDE_CODE_IDE_SKIP_VALID_CHECK),
  getWslDistroName: () => process.env.WSL_DISTRO_NAME,
  isWslDistroMatch: checkWSLDistroMatch,
  convertWindowsPath: (path, distroName) =>
    new WindowsToWSLConverter(distroName).toLocalPath(path),
  resolvePath: resolve,
  pathSeparator,
  isSupportedTerminal,
  getTerminalName: () => envDynamic.terminal,
  getParentPid: () => process.ppid,
  getAncestorPids: getAncestorPidsAsync,
  isProcessRunning,
  resolveConnectionHost: resolveIdeConnectionHost,
  reportError: logError,
})

export const findAvailableIDE = createFindAvailableIDEUseCase({
  cleanupStaleLockfiles: cleanupStaleIdeLockfiles,
  detectIDEs,
  createAbortController,
  isScrollDraining: getIsScrollDraining,
  now: Date.now,
  sleep,
})
