import { randomBytes } from 'crypto'
import { copyFile, mkdir, readFile, writeFile } from 'fs/promises'
import { homedir, platform } from 'os'
import { dirname, join } from 'path'
import type {
  TerminalEditor,
  TerminalSetupOutcome,
} from '../../application/terminalSetup/setupTerminal.js'
import { isFsInaccessible } from '../../utils/errors.js'
import { addItemToJSONCArray, safeParseJSONC } from '../../utils/json.js'
import { logError } from '../../utils/log.js'
import { jsonParse, jsonStringify } from '../../utils/slowOperations.js'

type VSCodeKeybinding = {
  key: string
  command: string
  args: { text: string }
  when: string
}

export type TerminalBindingSystem = Readonly<{
  readUtf8(path: string): Promise<string>
  writeUtf8(path: string, content: string): Promise<void>
  copyFile(source: string, destination: string): Promise<void>
  makeDirectory(path: string): Promise<void>
  getHomeDirectory(): string
  getPlatform(): NodeJS.Platform
  getEnvironmentVariable(name: string): string | undefined
  createBackupSuffix(): string
  logError(error: unknown): void
}>

export type TerminalBindingInstallers = Readonly<{
  installEditorBinding(editor: TerminalEditor): Promise<TerminalSetupOutcome>
  installAlacrittyBinding(): Promise<TerminalSetupOutcome>
  installZedBinding(): Promise<TerminalSetupOutcome>
}>

const productionSystem: TerminalBindingSystem = {
  readUtf8: path => readFile(path, { encoding: 'utf-8' }),
  writeUtf8: async (path, content) => {
    await writeFile(path, content, { encoding: 'utf-8' })
  },
  copyFile: async (source, destination) => {
    await copyFile(source, destination)
  },
  makeDirectory: async path => {
    await mkdir(path, { recursive: true })
  },
  getHomeDirectory: homedir,
  getPlatform: platform,
  getEnvironmentVariable: name => process.env[name],
  createBackupSuffix: () => randomBytes(4).toString('hex'),
  logError,
}

function isRemoteEditorSession(system: TerminalBindingSystem): boolean {
  const askpassMain =
    system.getEnvironmentVariable('VSCODE_GIT_ASKPASS_MAIN') ?? ''
  const executablePath = system.getEnvironmentVariable('PATH') ?? ''
  return [askpassMain, executablePath].some(value =>
    ['.vscode-server', '.cursor-server', '.windsurf-server'].some(marker =>
      value.includes(marker),
    ),
  )
}

function backupPathFor(
  system: TerminalBindingSystem,
  configPath: string,
): string {
  return `${configPath}.${system.createBackupSuffix()}.bak`
}

export function createTerminalBindingInstallers(
  system: TerminalBindingSystem = productionSystem,
): TerminalBindingInstallers {
  async function installEditorBinding(
    editor: TerminalEditor = 'VSCode',
  ): Promise<TerminalSetupOutcome> {
    if (isRemoteEditorSession(system)) {
      return { kind: 'remote-editor', editor }
    }

    const editorDirectory = editor === 'VSCode' ? 'Code' : editor
    const userDirectory = join(
      system.getHomeDirectory(),
      system.getPlatform() === 'win32'
        ? join('AppData', 'Roaming', editorDirectory, 'User')
        : system.getPlatform() === 'darwin'
          ? join(
              'Library',
              'Application Support',
              editorDirectory,
              'User',
            )
          : join('.config', editorDirectory, 'User'),
    )
    const configPath = join(userDirectory, 'keybindings.json')

    try {
      await system.makeDirectory(userDirectory)

      let content = '[]'
      let keybindings: VSCodeKeybinding[] = []
      let fileExists = false
      try {
        content = await system.readUtf8(configPath)
        fileExists = true
        keybindings = (safeParseJSONC(content) as VSCodeKeybinding[]) ?? []
      } catch (error: unknown) {
        if (!isFsInaccessible(error)) throw error
      }

      if (fileExists) {
        const backupPath = backupPathFor(system, configPath)
        try {
          await system.copyFile(configPath, backupPath)
        } catch {
          return {
            kind: 'editor-backup-failed',
            editor,
            configPath,
            backupPath,
          }
        }
      }

      const existingBinding = keybindings.find(
        binding =>
          binding.key === 'shift+enter' &&
          binding.command === 'workbench.action.terminal.sendSequence' &&
          binding.when === 'terminalFocus',
      )
      if (existingBinding) {
        return { kind: 'editor-binding-exists', editor, configPath }
      }

      const newKeybinding: VSCodeKeybinding = {
        key: 'shift+enter',
        command: 'workbench.action.terminal.sendSequence',
        args: { text: '\u001b\r' },
        when: 'terminalFocus',
      }
      const updatedContent = addItemToJSONCArray(content, newKeybinding)
      await system.writeUtf8(configPath, updatedContent)
      return { kind: 'editor-binding-installed', editor, configPath }
    } catch (error) {
      system.logError(error)
      throw new Error(
        `Failed to install ${editor} terminal Shift+Enter key binding`,
      )
    }
  }

  async function installAlacrittyBinding(): Promise<TerminalSetupOutcome> {
    const keybinding = `[[keyboard.bindings]]
key = "Return"
mods = "Shift"
chars = "\\u001B\\r"`
    const configPaths: string[] = []
    const xdgConfigHome = system.getEnvironmentVariable('XDG_CONFIG_HOME')
    configPaths.push(
      xdgConfigHome
        ? join(xdgConfigHome, 'alacritty', 'alacritty.toml')
        : join(
            system.getHomeDirectory(),
            '.config',
            'alacritty',
            'alacritty.toml',
          ),
    )

    if (system.getPlatform() === 'win32') {
      const appData = system.getEnvironmentVariable('APPDATA')
      if (appData) {
        configPaths.push(join(appData, 'alacritty', 'alacritty.toml'))
      }
    }

    let configPath: string | null = null
    let configContent = ''
    let configExists = false
    for (const candidate of configPaths) {
      try {
        configContent = await system.readUtf8(candidate)
        configPath = candidate
        configExists = true
        break
      } catch (error: unknown) {
        if (!isFsInaccessible(error)) throw error
      }
    }

    if (!configPath) configPath = configPaths[0] ?? null
    if (!configPath) {
      throw new Error('No valid config path found for Alacritty')
    }

    try {
      if (configExists) {
        if (
          configContent.includes('mods = "Shift"') &&
          configContent.includes('key = "Return"')
        ) {
          return { kind: 'alacritty-binding-exists', configPath }
        }

        const backupPath = backupPathFor(system, configPath)
        try {
          await system.copyFile(configPath, backupPath)
        } catch {
          return {
            kind: 'alacritty-backup-failed',
            configPath,
            backupPath,
          }
        }
      } else {
        await system.makeDirectory(dirname(configPath))
      }

      let updatedContent = configContent
      if (configContent && !configContent.endsWith('\n')) {
        updatedContent += '\n'
      }
      updatedContent += `\n${keybinding}\n`
      await system.writeUtf8(configPath, updatedContent)
      return { kind: 'alacritty-binding-installed', configPath }
    } catch (error) {
      system.logError(error)
      throw new Error('Failed to install Alacritty Shift+Enter key binding')
    }
  }

  async function installZedBinding(): Promise<TerminalSetupOutcome> {
    const zedDirectory = join(system.getHomeDirectory(), '.config', 'zed')
    const configPath = join(zedDirectory, 'keymap.json')

    try {
      await system.makeDirectory(zedDirectory)

      let keymapContent = '[]'
      let fileExists = false
      try {
        keymapContent = await system.readUtf8(configPath)
        fileExists = true
      } catch (error: unknown) {
        if (!isFsInaccessible(error)) throw error
      }

      if (fileExists) {
        if (keymapContent.includes('shift-enter')) {
          return { kind: 'zed-binding-exists', configPath }
        }

        const backupPath = backupPathFor(system, configPath)
        try {
          await system.copyFile(configPath, backupPath)
        } catch {
          return { kind: 'zed-backup-failed', configPath, backupPath }
        }
      }

      let keymap: Array<{
        context?: string
        bindings: Record<string, string | string[]>
      }>
      try {
        keymap = jsonParse(keymapContent)
        if (!Array.isArray(keymap)) keymap = []
      } catch {
        keymap = []
      }

      keymap.push({
        context: 'Terminal',
        bindings: {
          'shift-enter': ['terminal::SendText', '\u001b\r'],
        },
      })
      await system.writeUtf8(
        configPath,
        `${jsonStringify(keymap, null, 2)}\n`,
      )
      return { kind: 'zed-binding-installed', configPath }
    } catch (error) {
      system.logError(error)
      throw new Error('Failed to install Zed Shift+Enter key binding')
    }
  }

  return {
    installEditorBinding,
    installAlacrittyBinding,
    installZedBinding,
  }
}

export const terminalBindingInstallers = createTerminalBindingInstallers()
