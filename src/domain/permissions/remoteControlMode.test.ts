import { describe, expect, test } from 'bun:test'
import {
  getRemoteControlAutoModeError,
  getRemoteControlBypassModeError,
} from './remoteControlMode.js'

describe('remote control permission-mode Domain rules', () => {
  test('prioritizes configuration disablement over session availability', () => {
    expect(
      getRemoteControlBypassModeError({
        disabledByConfiguration: true,
        availableForSession: false,
      }),
    ).toBe(
      'Cannot set permission mode to bypassPermissions because it is disabled by settings or configuration',
    )
  })

  test('rejects bypass mode when the session did not opt in', () => {
    expect(
      getRemoteControlBypassModeError({
        disabledByConfiguration: false,
        availableForSession: false,
      }),
    ).toBe(
      'Cannot set permission mode to bypassPermissions because the session was not launched with --dangerously-skip-permissions',
    )
  })

  test('allows bypass mode when both requirements pass', () => {
    expect(
      getRemoteControlBypassModeError({
        disabledByConfiguration: false,
        availableForSession: true,
      }),
    ).toBeUndefined()
  })

  test('preserves auto-mode errors with and without a detailed reason', () => {
    expect(getRemoteControlAutoModeError('model unavailable')).toBe(
      'Cannot set permission mode to auto: model unavailable',
    )
    expect(getRemoteControlAutoModeError(undefined)).toBe(
      'Cannot set permission mode to auto',
    )
  })

  test('remains independent from UI, runtime, IO, and feature gates', async () => {
    const source = await Bun.file(
      new URL('./remoteControlMode.ts', import.meta.url),
    ).text()

    expect(source).not.toContain('react')
    expect(source).not.toContain('Bun.')
    expect(source).not.toContain('process.')
    expect(source).not.toContain('feature(')
    expect(source).not.toContain('bootstrap/')
    expect(source).not.toContain('infrastructure/')
  })
})
