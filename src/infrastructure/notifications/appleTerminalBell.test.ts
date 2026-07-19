import { describe, expect, test } from 'bun:test'
import {
  checkAppleTerminalBellDisabled,
  type AppleTerminalBellDependencies,
} from './appleTerminalBell.js'

function createDependencies(options?: {
  terminal?: string | null
  profile?: string
  defaultsCode?: number
  parsed?: Record<string, unknown>
  failure?: Error
}): {
  dependencies: AppleTerminalBellDependencies
  commands: Array<{ file: string; args: string[] }>
  parsedSources: string[]
  errors: unknown[]
} {
  const commands: Array<{ file: string; args: string[] }> = []
  const parsedSources: string[] = []
  const errors: unknown[] = []
  const dependencies: AppleTerminalBellDependencies = {
    getTerminal: () => options?.terminal ?? 'Apple_Terminal',
    async execute(file, args) {
      commands.push({ file, args })
      if (options?.failure) throw options.failure
      if (file === 'osascript') {
        return { stdout: options?.profile ?? 'Pro\n', code: 0 }
      }
      return {
        stdout: '<plist>settings</plist>',
        code: options?.defaultsCode ?? 0,
      }
    },
    async parsePlist(source) {
      parsedSources.push(source)
      return (
        options?.parsed ?? {
          'Window Settings': { Pro: { Bell: false } },
        }
      )
    },
    reportError: error => errors.push(error),
  }
  return { dependencies, commands, parsedSources, errors }
}

describe('Apple Terminal bell infrastructure', () => {
  test('does no process I/O outside Apple Terminal', async () => {
    const state = createDependencies({ terminal: 'iTerm.app' })

    expect(
      await checkAppleTerminalBellDisabled(state.dependencies),
    ).toBeFalse()
    expect(state.commands).toEqual([])
  })

  test('queries the active profile before exporting terminal defaults', async () => {
    const state = createDependencies()

    expect(
      await checkAppleTerminalBellDisabled(state.dependencies),
    ).toBeTrue()
    expect(state.commands).toEqual([
      {
        file: 'osascript',
        args: [
          '-e',
          'tell application "Terminal" to name of current settings of front window',
        ],
      },
      {
        file: 'defaults',
        args: ['export', 'com.apple.Terminal', '-'],
      },
    ])
    expect(state.parsedSources).toEqual(['<plist>settings</plist>'])
  })

  test('requires an active profile, successful export, and Bell=false', async () => {
    const emptyProfile = createDependencies({ profile: '  ' })
    expect(
      await checkAppleTerminalBellDisabled(emptyProfile.dependencies),
    ).toBeFalse()
    expect(emptyProfile.commands).toHaveLength(1)

    const failedDefaults = createDependencies({ defaultsCode: 1 })
    expect(
      await checkAppleTerminalBellDisabled(failedDefaults.dependencies),
    ).toBeFalse()
    expect(failedDefaults.parsedSources).toEqual([])

    const missingProfile = createDependencies({
      parsed: { 'Window Settings': { Basic: { Bell: false } } },
    })
    expect(
      await checkAppleTerminalBellDisabled(missingProfile.dependencies),
    ).toBeFalse()

    const enabledBell = createDependencies({
      parsed: { 'Window Settings': { Pro: { Bell: true } } },
    })
    expect(
      await checkAppleTerminalBellDisabled(enabledBell.dependencies),
    ).toBeFalse()
  })

  test('logs probe failures and reports the bell as available', async () => {
    const failure = new Error('osascript unavailable')
    const state = createDependencies({ failure })

    expect(
      await checkAppleTerminalBellDisabled(state.dependencies),
    ).toBeFalse()
    expect(state.errors).toEqual([failure])
  })
})
