import { describe, expect, test } from 'bun:test'
import { getConfigChangeSource } from './configChange.js'

describe('settings config change source', () => {
  test('maps settings sources to the established hook source names', () => {
    expect(getConfigChangeSource('userSettings')).toBe('user_settings')
    expect(getConfigChangeSource('projectSettings')).toBe('project_settings')
    expect(getConfigChangeSource('localSettings')).toBe('local_settings')
    expect(getConfigChangeSource('flagSettings')).toBe('policy_settings')
    expect(getConfigChangeSource('policySettings')).toBe('policy_settings')
  })
})
