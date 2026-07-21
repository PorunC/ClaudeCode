import { describe, expect, test } from 'bun:test'
import { createLoadSettingsDiagnosticsUseCase } from './loadSettingsDiagnostics.js'

describe('Settings diagnostics loading application flow', () => {
  test('loads and concatenates each diagnostic group sequentially', async () => {
    const events: string[] = []
    const loadDiagnostics = createLoadSettingsDiagnosticsUseCase({
      loadInstallationDiagnostics: async () => {
        events.push('installation:start')
        await Promise.resolve()
        events.push('installation:end')
        return ['installation']
      },
      loadInstallationHealthDiagnostics: async () => {
        events.push('health:start')
        await Promise.resolve()
        events.push('health:end')
        return ['health-a', 'health-b']
      },
      loadMemoryDiagnostics: async () => {
        events.push('memory:start')
        await Promise.resolve()
        events.push('memory:end')
        return ['memory']
      },
    })

    expect(await loadDiagnostics()).toEqual([
      'installation',
      'health-a',
      'health-b',
      'memory',
    ])
    expect(events).toEqual([
      'installation:start',
      'installation:end',
      'health:start',
      'health:end',
      'memory:start',
      'memory:end',
    ])
  })

  test('preserves failures and does not run later readers', async () => {
    const failure = new Error('health diagnostics failed')
    const events: string[] = []
    const loadDiagnostics = createLoadSettingsDiagnosticsUseCase({
      loadInstallationDiagnostics: async () => {
        events.push('installation')
        return []
      },
      loadInstallationHealthDiagnostics: async () => {
        events.push('health')
        throw failure
      },
      loadMemoryDiagnostics: async () => {
        events.push('memory')
        return []
      },
    })

    await expect(loadDiagnostics()).rejects.toBe(failure)
    expect(events).toEqual(['installation', 'health'])
  })
})
