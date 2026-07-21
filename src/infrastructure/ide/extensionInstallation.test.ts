import { describe, expect, test } from 'bun:test'
import {
  createIdeInstallationEnvironment,
  findVSCodeCommandInProcessCommand,
  getFallbackVSCodeIdeCommand,
  parseInstalledVSCodeExtensionVersion,
} from './extensionInstallation.js'

describe('IDE extension installation helpers', () => {
  test('clears DISPLAY only for Linux installation commands', () => {
    const environment = { DISPLAY: ':0', KEEP: 'value' }

    expect(createIdeInstallationEnvironment('linux', environment)).toEqual({
      DISPLAY: '',
      KEEP: 'value',
    })
    expect(environment).toEqual({ DISPLAY: ':0', KEEP: 'value' })
    expect(
      createIdeInstallationEnvironment('macos', environment),
    ).toBeUndefined()
  })

  test('parses only the established marketplace extension version', () => {
    expect(
      parseInstalledVSCodeExtensionVersion(
        'other.extension@9.9.9\nanthropic.claude-code@1.2.3\n',
      ),
    ).toBe('1.2.3')
    expect(
      parseInstalledVSCodeExtensionVersion(
        'anthropic.claude-code-internal@1.2.3',
      ),
    ).toBeNull()
    expect(parseInstalledVSCodeExtensionVersion(undefined)).toBeNull()
    expect(
      parseInstalledVSCodeExtensionVersion('anthropic.claude-code@'),
    ).toBeNull()
  })

  test('extracts supported VS Code family executables from parent commands', () => {
    expect(
      findVSCodeCommandInProcessCommand(
        '/Applications/Cursor.app/Contents/MacOS/Electron --args',
      ),
    ).toBe('/Applications/Cursor.app/Contents/Resources/app/bin/cursor')
    expect(
      findVSCodeCommandInProcessCommand(
        '/Applications/Visual Studio Code - Insiders.app/Contents/MacOS/Electron',
      ),
    ).toBe(
      '/Applications/Visual Studio Code - Insiders.app/Contents/Resources/app/bin/code',
    )
    expect(findVSCodeCommandInProcessCommand('/usr/bin/node')).toBeNull()
  })

  test('selects platform-specific fallback CLI names', () => {
    expect(getFallbackVSCodeIdeCommand('vscode', 'linux')).toBe('code')
    expect(getFallbackVSCodeIdeCommand('cursor', 'windows')).toBe(
      'cursor.cmd',
    )
    expect(getFallbackVSCodeIdeCommand('windsurf', 'macos')).toBe('windsurf')
    expect(getFallbackVSCodeIdeCommand('intellij', 'windows')).toBeNull()
  })
})
