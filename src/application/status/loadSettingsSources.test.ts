import { describe, expect, test } from 'bun:test'
import { createLoadSettingsSourcesUseCase } from './loadSettingsSources.js'

describe('Settings source application loading', () => {
  test('filters empty sources and reads file policy details sequentially', () => {
    const events: string[] = []
    const loadSettingsSources = createLoadSettingsSourcesUseCase({
      getEnabledSettingSources: () => {
        events.push('enabled')
        return [
          'userSettings',
          'projectSettings',
          'policySettings',
          'flagSettings',
        ]
      },
      getSettingsForSource: source => {
        events.push(`settings:${source}`)
        if (source === 'userSettings') return { theme: 'dark' }
        if (source === 'policySettings') return { permissions: {} }
        return {}
      },
      getPolicySettingsOrigin: () => {
        events.push('policy-origin')
        return 'file'
      },
      getManagedFileSettingsPresence: () => {
        events.push('managed-file-presence')
        return { hasBase: true, hasDropIns: true }
      },
    })

    expect(loadSettingsSources()).toEqual({
      sourcesWithSettings: ['userSettings', 'policySettings'],
      policyOrigin: 'file',
      managedFileSettingsPresence: {
        hasBase: true,
        hasDropIns: true,
      },
    })
    expect(events).toEqual([
      'enabled',
      'settings:userSettings',
      'settings:projectSettings',
      'settings:policySettings',
      'settings:flagSettings',
      'policy-origin',
      'managed-file-presence',
    ])
  })

  test('skips policy readers when no policy settings are loaded', () => {
    const loadSettingsSources = createLoadSettingsSourcesUseCase({
      getEnabledSettingSources: () => ['localSettings', 'policySettings'],
      getSettingsForSource: source =>
        source === 'localSettings' ? { sandbox: {} } : null,
      getPolicySettingsOrigin: () => {
        throw new Error('policy origin should not be read')
      },
      getManagedFileSettingsPresence: () => {
        throw new Error('managed file presence should not be read')
      },
    })

    expect(loadSettingsSources()).toEqual({
      sourcesWithSettings: ['localSettings'],
      policyOrigin: null,
      managedFileSettingsPresence: null,
    })
  })

  test('skips managed file reads for non-file policy origins', () => {
    let presenceCalls = 0
    const loadSettingsSources = createLoadSettingsSourcesUseCase({
      getEnabledSettingSources: () => ['policySettings'],
      getSettingsForSource: () => ({ permissions: {} }),
      getPolicySettingsOrigin: () => 'remote',
      getManagedFileSettingsPresence: () => {
        presenceCalls += 1
        return { hasBase: false, hasDropIns: false }
      },
    })

    expect(loadSettingsSources()).toEqual({
      sourcesWithSettings: ['policySettings'],
      policyOrigin: 'remote',
      managedFileSettingsPresence: null,
    })
    expect(presenceCalls).toBe(0)
  })

  test('preserves reader failures and stops before later reads', () => {
    const failure = new Error('project settings failed')
    const events: string[] = []
    const loadSettingsSources = createLoadSettingsSourcesUseCase({
      getEnabledSettingSources: () => ['userSettings', 'projectSettings'],
      getSettingsForSource: source => {
        events.push(source)
        if (source === 'projectSettings') throw failure
        return { theme: 'dark' }
      },
      getPolicySettingsOrigin: () => {
        events.push('policy-origin')
        return null
      },
      getManagedFileSettingsPresence: () => {
        events.push('managed-file-presence')
        return { hasBase: false, hasDropIns: false }
      },
    })

    expect(() => loadSettingsSources()).toThrow(failure)
    expect(events).toEqual(['userSettings', 'projectSettings'])
  })
})
