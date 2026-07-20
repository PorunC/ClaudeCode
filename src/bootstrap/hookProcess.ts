import { createHookProcessLauncher } from '../application/hooks/launchHookProcess.js'
import { spawnHookProcess } from '../infrastructure/hooks/spawnHookProcess.js'
import { findGitBashPath } from '../utils/windowsPaths.js'
import { buildPowerShellArgs } from '../utils/shell/powershellProvider.js'
import { getCachedPowerShellPath } from '../utils/shell/powershellDetection.js'

export const launchHookProcess = createHookProcessLauncher({
  getPowerShellPath: getCachedPowerShellPath,
  buildPowerShellArgs,
  findGitBashPath,
  spawn: spawnHookProcess,
})
