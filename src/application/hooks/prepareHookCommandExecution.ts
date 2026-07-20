import type { HookProcessEnvironment } from './launchHookProcess.js'

export type { HookProcessEnvironment } from './launchHookProcess.js'

export const DEFAULT_HOOK_EXECUTION_TIMEOUT_MS = 10 * 60 * 1000

export type HookPluginOptionValue =
  | string
  | number
  | boolean
  | string[]
export type HookPluginOptions = Record<string, HookPluginOptionValue>

export type HookEnvironmentEvent =
  | 'SessionStart'
  | 'Setup'
  | 'CwdChanged'
  | 'FileChanged'

export type PrepareHookCommandInput = {
  command: string
  shell?: string
  timeoutSeconds?: number
  hookEvent: string
  hookIndex?: number
  pluginRoot?: string
  pluginId?: string
  skillRoot?: string
}

export type PreparedHookCommand = {
  shellType: string
  command: string
  env: HookProcessEnvironment
  cwd: string
  isWindows: boolean
  timeoutMs: number
}

export type HookCommandPreparationDependencies = Readonly<{
  defaultShell: string
  defaultTimeoutMs: number
  getPlatform(): string
  getProjectRoot(): string
  pathExists(path: string): Promise<boolean>
  convertWindowsPath(path: string): string
  getPluginDataDir(pluginId: string): string
  loadPluginOptions(pluginId: string): HookPluginOptions
  substituteUserConfigVariables(
    command: string,
    options: HookPluginOptions,
  ): string
  getShellPrefix(): string | undefined
  formatShellPrefixCommand(prefix: string, command: string): string
  getSubprocessEnvironment(): HookProcessEnvironment
  getHookEnvFilePath(
    hookEvent: HookEnvironmentEvent,
    hookIndex: number,
  ): Promise<string>
  getCwd(): string
  getOriginalCwd(): string
  logWarning(message: string): void
}>

function isHookEnvironmentEvent(
  hookEvent: string,
): hookEvent is HookEnvironmentEvent {
  return (
    hookEvent === 'SessionStart' ||
    hookEvent === 'Setup' ||
    hookEvent === 'CwdChanged' ||
    hookEvent === 'FileChanged'
  )
}

/** Prepare one command Hook without owning filesystem or process APIs. */
export function createHookCommandPreparation(
  dependencies: HookCommandPreparationDependencies,
): (input: PrepareHookCommandInput) => Promise<PreparedHookCommand> {
  return async ({
    command: originalCommand,
    shell,
    timeoutSeconds,
    hookEvent,
    hookIndex,
    pluginRoot,
    pluginId,
    skillRoot,
  }) => {
    const isWindows = dependencies.getPlatform() === 'windows'
    const shellType = shell ?? dependencies.defaultShell
    const isPowerShell = shellType === 'powershell'
    const toHookPath =
      isWindows && !isPowerShell
        ? dependencies.convertWindowsPath
        : (path: string) => path

    const projectDir = dependencies.getProjectRoot()
    let command = originalCommand
    let pluginOptions: HookPluginOptions | undefined

    if (pluginRoot) {
      if (!(await dependencies.pathExists(pluginRoot))) {
        throw new Error(
          `Plugin directory does not exist: ${pluginRoot}` +
            (pluginId ? ` (${pluginId} — run /plugin to reinstall)` : ''),
        )
      }

      const rootPath = toHookPath(pluginRoot)
      command = command.replace(/\$\{CLAUDE_PLUGIN_ROOT\}/g, () => rootPath)
      if (pluginId) {
        const dataPath = toHookPath(dependencies.getPluginDataDir(pluginId))
        command = command.replace(/\$\{CLAUDE_PLUGIN_DATA\}/g, () => dataPath)
        pluginOptions = dependencies.loadPluginOptions(pluginId)
        command = dependencies.substituteUserConfigVariables(
          command,
          pluginOptions,
        )
      }
    }

    if (
      isWindows &&
      !isPowerShell &&
      command.trim().match(/\.sh(\s|$|")/) &&
      !command.trim().startsWith('bash ')
    ) {
      command = `bash ${command}`
    }

    const shellPrefix = isPowerShell
      ? undefined
      : dependencies.getShellPrefix()
    const finalCommand =
      !isPowerShell && shellPrefix
        ? dependencies.formatShellPrefixCommand(shellPrefix, command)
        : command
    const timeoutMs = timeoutSeconds
      ? timeoutSeconds * 1000
      : dependencies.defaultTimeoutMs

    const env: HookProcessEnvironment = {
      ...dependencies.getSubprocessEnvironment(),
      CLAUDE_PROJECT_DIR: toHookPath(projectDir),
    }
    if (pluginRoot) {
      env.CLAUDE_PLUGIN_ROOT = toHookPath(pluginRoot)
      if (pluginId) {
        env.CLAUDE_PLUGIN_DATA = toHookPath(
          dependencies.getPluginDataDir(pluginId),
        )
      }
    }
    if (pluginOptions) {
      for (const [key, value] of Object.entries(pluginOptions)) {
        const envKey = key.replace(/[^A-Za-z0-9_]/g, '_').toUpperCase()
        env[`CLAUDE_PLUGIN_OPTION_${envKey}`] = String(value)
      }
    }
    if (skillRoot) {
      env.CLAUDE_PLUGIN_ROOT = toHookPath(skillRoot)
    }

    if (
      !isPowerShell &&
      isHookEnvironmentEvent(hookEvent) &&
      hookIndex !== undefined
    ) {
      env.CLAUDE_ENV_FILE = await dependencies.getHookEnvFilePath(
        hookEvent,
        hookIndex,
      )
    }

    const requestedCwd = dependencies.getCwd()
    const cwd = (await dependencies.pathExists(requestedCwd))
      ? requestedCwd
      : dependencies.getOriginalCwd()
    if (cwd !== requestedCwd) {
      dependencies.logWarning(
        `Hooks: cwd ${requestedCwd} not found, falling back to original cwd`,
      )
    }

    return {
      shellType,
      command: finalCommand,
      env,
      cwd,
      isWindows,
      timeoutMs,
    }
  }
}
