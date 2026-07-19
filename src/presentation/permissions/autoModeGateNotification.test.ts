import { describe, expect, test } from 'bun:test'
import { getAutoModeUnavailableNotification } from './autoModeGateNotification.js'

describe('auto mode gate notification presentation', () => {
  test('formats every unavailable reason with established copy', () => {
    expect(getAutoModeUnavailableNotification('settings', 'external')).toBe(
      'auto mode disabled by settings',
    )
    expect(
      getAutoModeUnavailableNotification('circuit-breaker', 'external'),
    ).toBe('auto mode is unavailable for your plan')
    expect(getAutoModeUnavailableNotification('model', 'external')).toBe(
      'auto mode unavailable for this model',
    )
  })

  test('appends the Ant feedback channel exactly once', () => {
    expect(getAutoModeUnavailableNotification('model', 'ant')).toBe(
      'auto mode unavailable for this model · #claude-code-feedback',
    )
  })
})
