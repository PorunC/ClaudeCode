import { describe, expect, test } from 'bun:test'
import {
  createSetupTerminalUseCase,
  type TerminalSetupDependencies,
  type TerminalSetupOutcome,
} from './setupTerminal.js'

function createDependencies(
  terminal: string | null,
  events: string[],
  overrides: Partial<TerminalSetupDependencies> = {},
): TerminalSetupDependencies {
  const outcome = (kind: TerminalSetupOutcome['kind']) =>
    ({ kind }) as TerminalSetupOutcome
  return {
    getTerminal: () => terminal,
    configureAppleTerminal: async () => {
      events.push('configure:apple')
      return outcome('apple-terminal-configured')
    },
    installEditorBinding: async editor => {
      events.push(`configure:${editor}`)
      return {
        kind: 'editor-binding-installed',
        editor,
        configPath: '/keybindings.json',
      }
    },
    installAlacrittyBinding: async () => {
      events.push('configure:alacritty')
      return outcome('alacritty-binding-installed')
    },
    installZedBinding: async () => {
      events.push('configure:zed')
      return outcome('zed-binding-installed')
    },
    recordSuccessfulSetup: selectedTerminal => {
      events.push(`record:${selectedTerminal}`)
    },
    markOnboardingComplete: () => {
      events.push('onboarding')
    },
    ...overrides,
  }
}

describe('setup terminal use case', () => {
  test.each([
    ['Apple_Terminal', 'configure:apple'],
    ['vscode', 'configure:VSCode'],
    ['cursor', 'configure:Cursor'],
    ['windsurf', 'configure:Windsurf'],
    ['alacritty', 'configure:alacritty'],
    ['zed', 'configure:zed'],
  ])('dispatches %s before recording completion', async (terminal, event) => {
    const events: string[] = []
    await createSetupTerminalUseCase(
      createDependencies(terminal, events),
    )()
    expect(events).toEqual([event, `record:${terminal}`, 'onboarding'])
  })

  test('preserves no-op setup state for an unrecognized terminal', async () => {
    const events: string[] = []
    const result = await createSetupTerminalUseCase(
      createDependencies('unknown', events),
    )()
    expect(result).toEqual({ kind: 'no-op' })
    expect(events).toEqual(['record:unknown', 'onboarding'])
  })

  test('does not record completion when terminal configuration throws', async () => {
    const events: string[] = []
    const setup = createSetupTerminalUseCase(
      createDependencies('zed', events, {
        installZedBinding: async () => {
          events.push('configure:zed')
          throw new Error('write failed')
        },
      }),
    )

    expect(setup()).rejects.toThrow('write failed')
    expect(events).toEqual(['configure:zed'])
  })
})
