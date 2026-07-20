import {
  createHookCommandPreparation,
  DEFAULT_HOOK_EXECUTION_TIMEOUT_MS,
} from '../application/hooks/prepareHookCommandExecution.js'
import { getOriginalCwd, getProjectRoot } from './state.js'
import { formatShellPrefixCommand } from '../utils/bash/shellPrefix.js'
import { getCwd } from '../utils/cwd.js'
import { logForDebugging } from '../utils/debug.js'
import { pathExists } from '../utils/file.js'
import { getPlatform } from '../utils/platform.js'
import { getPluginDataDir } from '../utils/plugins/pluginDirectories.js'
import {
  loadPluginOptions,
  substituteUserConfigVariables,
} from '../utils/plugins/pluginOptionsStorage.js'
import { getHookEnvFilePath } from '../utils/sessionEnvironment.js'
import { DEFAULT_HOOK_SHELL } from '../utils/shell/shellProvider.js'
import { subprocessEnv } from '../utils/subprocessEnv.js'
import { windowsPathToPosixPath } from '../utils/windowsPaths.js'

export const prepareHookCommandExecution = createHookCommandPreparation({
  defaultShell: DEFAULT_HOOK_SHELL,
  defaultTimeoutMs: DEFAULT_HOOK_EXECUTION_TIMEOUT_MS,
  getPlatform,
  getProjectRoot,
  pathExists,
  convertWindowsPath: windowsPathToPosixPath,
  getPluginDataDir,
  loadPluginOptions,
  substituteUserConfigVariables,
  getShellPrefix: () => process.env.CLAUDE_CODE_SHELL_PREFIX,
  formatShellPrefixCommand,
  getSubprocessEnvironment: subprocessEnv,
  getHookEnvFilePath,
  getCwd,
  getOriginalCwd,
  logWarning(message) {
    logForDebugging(message, { level: 'warn' })
  },
})
