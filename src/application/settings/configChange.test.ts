import { describe, expect, test } from 'bun:test'
import { isDetectedSettingsChangeAllowed } from './configChange.js'

describe('settings config change application flow', () => {
  test('forwards the mapped source and path to the hook runner', async () => {
    const calls: Array<[string, string | undefined]> = []

    const isAllowed = await isDetectedSettingsChangeAllowed(
      'projectSettings',
      '/workspace/.claude/settings.json',
      async (source, filePath) => {
        calls.push([source, filePath])
        return []
      },
    )

    expect(isAllowed).toBe(true)
    expect(calls).toEqual([
      ['project_settings', '/workspace/.claude/settings.json'],
    ])
  })

  test('blocks the change when any hook result is blocking', async () => {
    expect(
      await isDetectedSettingsChangeAllowed(
        'userSettings',
        '/home/user/.claude/settings.json',
        async () => [{ blocked: false }, { blocked: true }],
      ),
    ).toBe(false)
  })

  test('propagates hook runner failures', async () => {
    const failure = new Error('hook execution failed')

    expect(
      isDetectedSettingsChangeAllowed(
        'localSettings',
        '/workspace/.claude/settings.local.json',
        async () => {
          throw failure
        },
      ),
    ).rejects.toBe(failure)
  })
})
