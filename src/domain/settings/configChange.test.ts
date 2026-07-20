import { describe, expect, test } from 'bun:test'
import {
  applyConfigChangeBlockingPolicy,
  getConfigChangeSource,
} from './configChange.js'

describe('settings config change source', () => {
  test('maps settings sources to the established hook source names', () => {
    expect(getConfigChangeSource('userSettings')).toBe('user_settings')
    expect(getConfigChangeSource('projectSettings')).toBe('project_settings')
    expect(getConfigChangeSource('localSettings')).toBe('local_settings')
    expect(getConfigChangeSource('flagSettings')).toBe('policy_settings')
    expect(getConfigChangeSource('policySettings')).toBe('policy_settings')
  })

  test('returns non-policy results without copying or changing identity', () => {
    const results = [
      { blocked: true, id: 'one' },
      { blocked: false, id: 'two' },
    ]
    const output = applyConfigChangeBlockingPolicy(
      'project_settings',
      results,
    )
    expect(output).toBe(results)
    expect(output[0]).toBe(results[0])
    expect(output[1]).toBe(results[1])
  })

  test('clones every policy result and forces blocking off', () => {
    const results = [
      { blocked: true, id: 'one' },
      { blocked: false, id: 'two' },
    ]
    const output = applyConfigChangeBlockingPolicy(
      'policy_settings',
      results,
    )
    expect(output).toEqual([
      { blocked: false, id: 'one' },
      { blocked: false, id: 'two' },
    ])
    expect(output).not.toBe(results)
    expect(output[0]).not.toBe(results[0])
    expect(output[1]).not.toBe(results[1])
    expect(results[0]?.blocked).toBe(true)
  })

  test('preserves policy map behavior for an empty result array', () => {
    const results: Array<{ blocked: boolean }> = []
    const output = applyConfigChangeBlockingPolicy(
      'policy_settings',
      results,
    )
    expect(output).toEqual([])
    expect(output).not.toBe(results)
  })
})
