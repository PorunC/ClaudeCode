import { describe, expect, test } from 'bun:test'
import {
  createHookCommandPreparation,
  type HookCommandPreparationDependencies,
  type HookPluginOptions,
} from './prepareHookCommandExecution.js'

function createHarness(
  overrides: Partial<HookCommandPreparationDependencies> = {},
) {
  const events: string[] = []
  const dependencies: HookCommandPreparationDependencies = {
    defaultShell: 'bash',
    defaultTimeoutMs: 600_000,
    getPlatform() {
      events.push('platform')
      return 'linux'
    },
    getProjectRoot() {
      events.push('project-root')
      return '/project'
    },
    async pathExists(path) {
      events.push(`exists:${path}`)
      return true
    },
    convertWindowsPath(path) {
      events.push(`convert:${path}`)
      return path.replace(/^C:\\/, '/c/').replace(/\\/g, '/')
    },
    getPluginDataDir(pluginId) {
      events.push(`plugin-data:${pluginId}`)
      return 'C:\\plugin-data'
    },
    loadPluginOptions(pluginId) {
      events.push(`plugin-options:${pluginId}`)
      return {}
    },
    substituteUserConfigVariables(command, options) {
      events.push('substitute-options')
      return command.replace(/\$\{user_config\.([^}]+)\}/g, (_match, key) =>
        String(options[key]),
      )
    },
    getShellPrefix() {
      events.push('shell-prefix')
      return undefined
    },
    formatShellPrefixCommand(prefix, command) {
      events.push(`format-prefix:${prefix}`)
      return `${prefix}[${command}]`
    },
    getSubprocessEnvironment() {
      events.push('subprocess-env')
      return { BASE: 'value' }
    },
    async getHookEnvFilePath(hookEvent, hookIndex) {
      events.push(`env-file:${hookEvent}:${hookIndex}`)
      return `/env/${hookEvent}-${hookIndex}.sh`
    },
    getCwd() {
      events.push('cwd')
      return '/worktree'
    },
    getOriginalCwd() {
      events.push('original-cwd')
      return '/original'
    },
    logWarning(message) {
      events.push(`warn:${message}`)
    },
    ...overrides,
  }
  return {
    events,
    prepare: createHookCommandPreparation(dependencies),
  }
}

describe('hook command preparation application flow', () => {
  test('prepares a default non-Windows bash command', async () => {
    const harness = createHarness()

    await expect(
      harness.prepare({ command: 'echo ok', hookEvent: 'Stop' }),
    ).resolves.toEqual({
      shellType: 'bash',
      command: 'echo ok',
      env: { BASE: 'value', CLAUDE_PROJECT_DIR: '/project' },
      cwd: '/worktree',
      isWindows: false,
      timeoutMs: 600_000,
    })
    expect(harness.events).toEqual([
      'platform',
      'project-root',
      'shell-prefix',
      'subprocess-env',
      'cwd',
      'exists:/worktree',
    ])
  })

  test('preserves Windows bash plugin substitution and environment order', async () => {
    const options: HookPluginOptions = {
      'foo-bar': 'configured',
      list: ['one', 'two'],
    }
    const dataCalls: string[] = []
    const harness = createHarness({
      getPlatform: () => 'windows',
      getProjectRoot: () => 'C:\\project',
      getPluginDataDir(pluginId) {
        dataCalls.push(pluginId)
        return 'C:\\plugin-data'
      },
      loadPluginOptions: () => options,
      getShellPrefix: () => 'wrapper',
      getCwd: () => 'C:\\worktree',
      getHookEnvFilePath: async () => 'C:\\env-file.sh',
    })

    await expect(
      harness.prepare({
        command:
          '${CLAUDE_PLUGIN_ROOT}/run.sh ${CLAUDE_PLUGIN_DATA} ${user_config.foo-bar}',
        hookEvent: 'SessionStart',
        hookIndex: 3,
        pluginRoot: 'C:\\plugin\\$&',
        pluginId: 'plugin@example',
        skillRoot: 'C:\\skill',
        timeoutSeconds: 12,
      }),
    ).resolves.toEqual({
      shellType: 'bash',
      command:
        'wrapper[bash /c/plugin/$&/run.sh /c/plugin-data configured]',
      env: {
        BASE: 'value',
        CLAUDE_PROJECT_DIR: '/c/project',
        CLAUDE_PLUGIN_ROOT: '/c/skill',
        CLAUDE_PLUGIN_DATA: '/c/plugin-data',
        CLAUDE_PLUGIN_OPTION_FOO_BAR: 'configured',
        CLAUDE_PLUGIN_OPTION_LIST: 'one,two',
        CLAUDE_ENV_FILE: 'C:\\env-file.sh',
      },
      cwd: 'C:\\worktree',
      isWindows: true,
      timeoutMs: 12_000,
    })
    expect(dataCalls).toEqual(['plugin@example', 'plugin@example'])
  })

  test('keeps PowerShell paths native and skips bash-only preparation', async () => {
    const harness = createHarness({
      getPlatform: () => 'windows',
      getProjectRoot: () => 'C:\\project',
      getPluginDataDir: () => 'C:\\plugin-data',
      loadPluginOptions: () => ({ key: 'value' }),
      getShellPrefix() {
        throw new Error('PowerShell must not read the bash prefix')
      },
      getHookEnvFilePath() {
        throw new Error('PowerShell must not create a bash env file')
      },
      getCwd: () => 'C:\\worktree',
    })

    await expect(
      harness.prepare({
        command: '${CLAUDE_PLUGIN_ROOT}\\run.sh ${CLAUDE_PLUGIN_DATA}',
        shell: 'powershell',
        hookEvent: 'Setup',
        hookIndex: 1,
        pluginRoot: 'C:\\plugin',
        pluginId: 'plugin@example',
      }),
    ).resolves.toMatchObject({
      shellType: 'powershell',
      command: 'C:\\plugin\\run.sh C:\\plugin-data',
      env: {
        BASE: 'value',
        CLAUDE_PROJECT_DIR: 'C:\\project',
        CLAUDE_PLUGIN_ROOT: 'C:\\plugin',
        CLAUDE_PLUGIN_DATA: 'C:\\plugin-data',
        CLAUDE_PLUGIN_OPTION_KEY: 'value',
      },
      cwd: 'C:\\worktree',
      isWindows: true,
    })
  })

  test('fails before plugin configuration and process environment reads', async () => {
    const harness = createHarness({
      pathExists: async path => path !== '/missing-plugin',
    })

    await expect(
      harness.prepare({
        command: 'run',
        hookEvent: 'Stop',
        pluginRoot: '/missing-plugin',
        pluginId: 'plugin@example',
      }),
    ).rejects.toThrow(
      'Plugin directory does not exist: /missing-plugin (plugin@example — run /plugin to reinstall)',
    )
    expect(harness.events).toEqual(['platform', 'project-root'])
  })

  test('ignores plugin identity without a plugin root and applies skill root', async () => {
    const harness = createHarness({
      loadPluginOptions() {
        throw new Error('plugin options must not load without a plugin root')
      },
      getPluginDataDir() {
        throw new Error('plugin data must not resolve without a plugin root')
      },
    })

    await expect(
      harness.prepare({
        command: '${CLAUDE_PLUGIN_DATA}',
        hookEvent: 'Stop',
        pluginId: 'plugin@example',
        skillRoot: '/skill',
      }),
    ).resolves.toMatchObject({
      command: '${CLAUDE_PLUGIN_DATA}',
      env: {
        BASE: 'value',
        CLAUDE_PROJECT_DIR: '/project',
        CLAUDE_PLUGIN_ROOT: '/skill',
      },
    })
  })

  test('creates env files only for indexed bash lifecycle events', async () => {
    const lifecycle = createHarness()
    const statusLine = createHarness()

    await expect(
      lifecycle.prepare({
        command: 'run',
        hookEvent: 'CwdChanged',
        hookIndex: 4,
      }),
    ).resolves.toMatchObject({
      env: expect.objectContaining({
        CLAUDE_ENV_FILE: '/env/CwdChanged-4.sh',
      }),
    })
    await statusLine.prepare({
      command: 'run',
      hookEvent: 'StatusLine',
      hookIndex: 4,
    })
    expect(statusLine.events.some(event => event.startsWith('env-file:'))).toBe(
      false,
    )
  })

  test('falls back from a deleted cwd and preserves warning text', async () => {
    const harness = createHarness({
      pathExists: async path => path !== '/worktree',
    })

    await expect(
      harness.prepare({ command: 'run', hookEvent: 'Stop' }),
    ).resolves.toMatchObject({ cwd: '/original' })
    expect(harness.events).toEqual([
      'platform',
      'project-root',
      'shell-prefix',
      'subprocess-env',
      'cwd',
      'original-cwd',
      'warn:Hooks: cwd /worktree not found, falling back to original cwd',
    ])
  })

  test('preserves timeout truthiness and Windows bash prefix rules', async () => {
    const zeroTimeout = createHarness({ getPlatform: () => 'windows' })
    const negativeTimeout = createHarness({ getPlatform: () => 'windows' })

    await expect(
      zeroTimeout.prepare({
        command: 'bash script.sh',
        timeoutSeconds: 0,
        hookEvent: 'Stop',
      }),
    ).resolves.toMatchObject({
      command: 'bash script.sh',
      timeoutMs: 600_000,
    })
    await expect(
      negativeTimeout.prepare({
        command: 'script.sh',
        timeoutSeconds: -1,
        hookEvent: 'Stop',
      }),
    ).resolves.toMatchObject({
      command: 'bash script.sh',
      timeoutMs: -1000,
    })
  })
})
