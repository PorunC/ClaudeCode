import { describe, expect, test } from 'bun:test'
import {
  createAppleTerminalConfigurator,
  type AppleTerminalSystem,
} from './appleTerminalSettings.js'

function createSystem(options: {
  defaultProfile?: string
  startupProfile?: string
  plistCodes?: number[]
  backupPath?: string | null
  restoreStatus?: 'restored' | 'no_backup' | 'failed'
} = {}) {
  const events: string[] = []
  const plistCodes = [...(options.plistCodes ?? [])]
  const system: AppleTerminalSystem = {
    backupPreferences: async () => {
      events.push('backup')
      return options.backupPath === undefined
        ? '/terminal.plist.bak'
        : options.backupPath
    },
    restorePreferences: async () => {
      events.push('restore')
      return options.restoreStatus === 'failed'
        ? { status: 'failed', backupPath: '/terminal.plist.bak' }
        : { status: options.restoreStatus ?? 'no_backup' }
    },
    getPreferencesPath: () => '/terminal.plist',
    markSetupComplete: () => {
      events.push('complete')
    },
    runFile: async (file, args) => {
      events.push(`run:${file}:${args.join('|')}`)
      if (file === 'defaults' && args[2] === 'Default Window Settings') {
        return {
          stdout: options.defaultProfile ?? 'Default\n',
          code: 0,
        }
      }
      if (file === 'defaults' && args[2] === 'Startup Window Settings') {
        return {
          stdout: options.startupProfile ?? 'Startup\n',
          code: 0,
        }
      }
      return { stdout: '', code: plistCodes.shift() ?? 0 }
    },
    logError: error => {
      events.push(`error:${String(error)}`)
    },
  }
  return { system, events }
}

describe('Apple Terminal settings adapter', () => {
  test('updates distinct default and startup profiles before flushing', async () => {
    const harness = createSystem()
    const result = await createAppleTerminalConfigurator(harness.system)()

    expect(result).toEqual({ kind: 'apple-terminal-configured' })
    expect(harness.events).toEqual([
      'backup',
      'run:defaults:read|com.apple.Terminal|Default Window Settings',
      'run:defaults:read|com.apple.Terminal|Startup Window Settings',
      "run:/usr/libexec/PlistBuddy:-c|Add :'Window Settings':'Default':useOptionAsMetaKey bool true|/terminal.plist",
      "run:/usr/libexec/PlistBuddy:-c|Add :'Window Settings':'Default':Bell bool false|/terminal.plist",
      "run:/usr/libexec/PlistBuddy:-c|Add :'Window Settings':'Startup':useOptionAsMetaKey bool true|/terminal.plist",
      "run:/usr/libexec/PlistBuddy:-c|Add :'Window Settings':'Startup':Bell bool false|/terminal.plist",
      'run:killall:cfprefsd',
      'complete',
    ])
  })

  test('falls back from PlistBuddy add to set and skips a duplicate profile', async () => {
    const harness = createSystem({
      defaultProfile: 'Shared',
      startupProfile: 'Shared',
      plistCodes: [1, 0, 1, 0],
    })
    await createAppleTerminalConfigurator(harness.system)()

    expect(
      harness.events.filter(event => event.includes('/usr/libexec/PlistBuddy')),
    ).toEqual([
      "run:/usr/libexec/PlistBuddy:-c|Add :'Window Settings':'Shared':useOptionAsMetaKey bool true|/terminal.plist",
      "run:/usr/libexec/PlistBuddy:-c|Set :'Window Settings':'Shared':useOptionAsMetaKey true|/terminal.plist",
      "run:/usr/libexec/PlistBuddy:-c|Add :'Window Settings':'Shared':Bell bool false|/terminal.plist",
      "run:/usr/libexec/PlistBuddy:-c|Set :'Window Settings':'Shared':Bell false|/terminal.plist",
    ])
  })

  test('restores preferences and preserves the established failure message', async () => {
    const harness = createSystem({
      backupPath: null,
      restoreStatus: 'failed',
    })
    const configure = createAppleTerminalConfigurator(harness.system)

    expect(configure()).rejects.toThrow(
      'Failed to enable Option as Meta key for Terminal.app. Restoring from backup failed, try manually with: defaults import com.apple.Terminal /terminal.plist.bak',
    )
    expect(harness.events).toEqual([
      'backup',
      'error:Error: Failed to create backup of Terminal.app preferences, bailing out',
      'restore',
    ])
  })
})
