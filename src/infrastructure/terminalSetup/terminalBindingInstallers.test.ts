import { describe, expect, test } from 'bun:test'
import {
  createTerminalBindingInstallers,
  type TerminalBindingSystem,
} from './terminalBindingInstallers.js'

function inaccessible(): NodeJS.ErrnoException {
  return Object.assign(new Error('missing'), { code: 'ENOENT' })
}

function createSystem(options: {
  files?: Record<string, string>
  environment?: Record<string, string>
  platform?: NodeJS.Platform
  failCopies?: boolean
} = {}) {
  const files = new Map(Object.entries(options.files ?? {}))
  const events: string[] = []
  const system: TerminalBindingSystem = {
    readUtf8: async path => {
      events.push(`read:${path}`)
      const content = files.get(path)
      if (content === undefined) throw inaccessible()
      return content
    },
    writeUtf8: async (path, content) => {
      events.push(`write:${path}`)
      files.set(path, content)
    },
    copyFile: async (source, destination) => {
      events.push(`copy:${source}:${destination}`)
      if (options.failCopies) throw new Error('copy failed')
      const content = files.get(source)
      if (content === undefined) throw inaccessible()
      files.set(destination, content)
    },
    makeDirectory: async path => {
      events.push(`mkdir:${path}`)
    },
    getHomeDirectory: () => '/home/test',
    getPlatform: () => options.platform ?? 'linux',
    getEnvironmentVariable: name => options.environment?.[name],
    createBackupSuffix: () => 'deadbeef',
    logError: error => {
      events.push(`error:${String(error)}`)
    },
  }
  return { system, files, events }
}

describe('terminal binding installers', () => {
  test('returns remote editor guidance without touching the filesystem', async () => {
    const harness = createSystem({
      environment: { PATH: '/opt/.cursor-server/bin' },
    })
    const installers = createTerminalBindingInstallers(harness.system)

    expect(await installers.installEditorBinding('Cursor')).toEqual({
      kind: 'remote-editor',
      editor: 'Cursor',
    })
    expect(harness.events).toEqual([])
  })

  test('backs up editor keybindings before reporting an existing binding', async () => {
    const configPath = '/home/test/.config/Code/User/keybindings.json'
    const original = JSON.stringify([
      {
        key: 'shift+enter',
        command: 'workbench.action.terminal.sendSequence',
        args: { text: '\u001b\r' },
        when: 'terminalFocus',
      },
    ])
    const harness = createSystem({ files: { [configPath]: original } })

    expect(
      await createTerminalBindingInstallers(
        harness.system,
      ).installEditorBinding('VSCode'),
    ).toEqual({
      kind: 'editor-binding-exists',
      editor: 'VSCode',
      configPath,
    })
    expect(harness.events).toEqual([
      'mkdir:/home/test/.config/Code/User',
      `read:${configPath}`,
      `copy:${configPath}:${configPath}.deadbeef.bak`,
    ])
    expect(harness.files.get(`${configPath}.deadbeef.bak`)).toBe(original)
  })

  test('preserves JSONC while installing an editor binding', async () => {
    const configPath = '/home/test/.config/Windsurf/User/keybindings.json'
    const original = '[\n  // retained comment\n]'
    const harness = createSystem({ files: { [configPath]: original } })
    const result = await createTerminalBindingInstallers(
      harness.system,
    ).installEditorBinding('Windsurf')

    expect(result).toEqual({
      kind: 'editor-binding-installed',
      editor: 'Windsurf',
      configPath,
    })
    expect(harness.files.get(configPath)).toContain('// retained comment')
    expect(harness.files.get(configPath)).toContain('shift+enter')
    expect(harness.files.get(`${configPath}.deadbeef.bak`)).toBe(original)
  })

  test('creates the preferred Alacritty config when none exists', async () => {
    const configPath = '/xdg/alacritty/alacritty.toml'
    const harness = createSystem({
      environment: { XDG_CONFIG_HOME: '/xdg' },
    })
    const result = await createTerminalBindingInstallers(
      harness.system,
    ).installAlacrittyBinding()

    expect(result).toEqual({
      kind: 'alacritty-binding-installed',
      configPath,
    })
    expect(harness.events).toEqual([
      `read:${configPath}`,
      'mkdir:/xdg/alacritty',
      `write:${configPath}`,
    ])
    expect(harness.files.get(configPath)).toBe(
      '\n[[keyboard.bindings]]\nkey = "Return"\nmods = "Shift"\nchars = "\\u001B\\r"\n',
    )
  })

  test('normalizes an invalid Zed keymap after preserving its backup', async () => {
    const configPath = '/home/test/.config/zed/keymap.json'
    const harness = createSystem({ files: { [configPath]: '{invalid' } })
    const result = await createTerminalBindingInstallers(
      harness.system,
    ).installZedBinding()

    expect(result).toEqual({ kind: 'zed-binding-installed', configPath })
    expect(harness.files.get(`${configPath}.deadbeef.bak`)).toBe('{invalid')
    expect(JSON.parse(harness.files.get(configPath)!)).toEqual([
      {
        context: 'Terminal',
        bindings: {
          'shift-enter': ['terminal::SendText', '\u001b\r'],
        },
      },
    ])
  })

  test('returns the established backup path when copying fails', async () => {
    const configPath = '/home/test/.config/zed/keymap.json'
    const harness = createSystem({
      files: { [configPath]: '[]' },
      failCopies: true,
    })

    expect(
      await createTerminalBindingInstallers(
        harness.system,
      ).installZedBinding(),
    ).toEqual({
      kind: 'zed-backup-failed',
      configPath,
      backupPath: `${configPath}.deadbeef.bak`,
    })
  })
})
