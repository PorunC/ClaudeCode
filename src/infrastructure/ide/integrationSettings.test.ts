import { describe, expect, test } from 'bun:test'
import { isIdeAutoInstallEnabled } from './integrationSettings.js'

describe('IDE integration settings adapter', () => {
  test('defaults auto-install to enabled', () => {
    expect(
      isIdeAutoInstallEnabled({
        getAutoInstallSetting: () => undefined,
        getSkipAutoInstallEnvironment: () => undefined,
      }),
    ).toBe(true)
  })

  test('honors the persisted setting and truthy environment override', () => {
    expect(
      isIdeAutoInstallEnabled({
        getAutoInstallSetting: () => false,
        getSkipAutoInstallEnvironment: () => undefined,
      }),
    ).toBe(false)
    expect(
      isIdeAutoInstallEnabled({
        getAutoInstallSetting: () => true,
        getSkipAutoInstallEnvironment: () => 'yes',
      }),
    ).toBe(false)
  })

  test('preserves falsy environment parsing and read order', () => {
    const events: string[] = []
    expect(
      isIdeAutoInstallEnabled({
        getAutoInstallSetting: () => {
          events.push('setting')
          return true
        },
        getSkipAutoInstallEnvironment: () => {
          events.push('environment')
          return 'false'
        },
      }),
    ).toBe(true)
    expect(events).toEqual(['setting', 'environment'])
  })
})
