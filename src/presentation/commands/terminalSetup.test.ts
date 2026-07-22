import { describe, expect, test } from 'bun:test'
import type { TerminalSetupOutcome } from '../../application/terminalSetup/setupTerminal.js'
import {
  createTerminalSetupPresentation,
  formatTerminalSetupOutcome,
  type TerminalSetupPresentationRuntime,
} from './terminalSetup.js'

function createRuntime(
  overrides: Partial<TerminalSetupPresentationRuntime> = {},
): TerminalSetupPresentationRuntime {
  return {
    getTerminal: () => 'vscode',
    getOperatingSystem: () => 'linux',
    getPlatform: () => 'linux',
    runSetup: async () => ({
      kind: 'editor-binding-installed',
      editor: 'VSCode',
      configPath: '/home/test/keybindings.json',
    }),
    shouldInstallShellCompletion: () => false,
    installShellCompletion: async () => 'completion',
    isShiftEnterKeyBindingInstalled: () => false,
    hasUsedBackslashReturn: () => false,
    markBackslashReturnUsed: () => {},
    ...overrides,
  }
}

describe('terminal setup presentation', () => {
  test('formats the existing setup outcome without performing I/O', () => {
    const outcome: TerminalSetupOutcome = {
      kind: 'alacritty-binding-installed',
      configPath: '/home/test/.config/alacritty/alacritty.toml',
    }
    const message = formatTerminalSetupOutcome(outcome, 'dark')

    expect(message).toContain('Installed Alacritty Shift+Enter key binding')
    expect(message).toContain(
      'You may need to restart Alacritty for changes to take effect',
    )
    expect(message).toContain(outcome.configPath)
  })

  test('appends shell completion only when the composed gate enables it', async () => {
    const presentation = createTerminalSetupPresentation(
      createRuntime({ shouldInstallShellCompletion: () => true }),
    )
    expect(await presentation.setupTerminal('dark')).toContain('completion')
  })

  test('keeps native terminal and unsupported terminal command messages', async () => {
    const native = createTerminalSetupPresentation(
      createRuntime({ getTerminal: () => 'kitty' }),
    )
    let nativeMessage = ''
    await native.call(
      message => {
        nativeMessage = message
      },
      { options: { theme: 'dark' } } as never,
      '',
    )
    expect(nativeMessage).toContain(
      'Shift+Enter is natively supported in Kitty.',
    )

    const unsupported = createTerminalSetupPresentation(
      createRuntime({ getTerminal: () => 'tmux' }),
    )
    let unsupportedMessage = ''
    await unsupported.call(
      message => {
        unsupportedMessage = message
      },
      { options: { theme: 'dark' } } as never,
      '',
    )
    expect(unsupportedMessage).toContain(
      'Terminal setup cannot be run from tmux.',
    )
    expect(unsupportedMessage).toContain(
      String.raw`Note: You can already use backslash (\\) + return to add newlines.`,
    )
  })
})
