import { describe, expect, test } from 'bun:test'
import { isValidElement } from 'react'
import { SettingsPanel } from '../../components/Settings/SettingsPanel.js'
import type { OutputStyleCatalog } from '../settings/OutputStylePicker.js'
import { createSettingsCommandCall } from './settings.js'

describe('Settings command presentation', () => {
  test('constructs each established tab with the injected Settings loaders', async () => {
    const loadIDEStatus = () => ({
      ideClient: undefined,
      ideClientName: null,
      ideInstallationStatus: null,
    })
    const loadModelDisplay = () => ({
      baseLabel: 'Default (claude-sonnet)',
      claudeAiDefaultDescription: null,
    })
    const loadPrimaryStatus = () => ({
      sessionId: 'session-123',
      sessionTitle: undefined,
      cwd: '/workspace',
      authStatus: {
        account: { accountInfo: undefined, isDemo: false },
        apiProvider: { apiProvider: 'firstParty' as const },
      },
    })
    const loadSandboxStatus = () => null
    const loadSettingsSources = () => ({
      sourcesWithSettings: [],
      policyOrigin: null,
      managedFileSettingsPresence: null,
    })
    const loadSettingsDiagnostics = async () => ['diagnostic']
    const loadOutputStyleCatalog = async (): Promise<OutputStyleCatalog> => ({
      default: null,
    })
    const onDone = () => {}
    const context = { marker: 'command-context' }

    for (const defaultTab of ['Config', 'Status', 'Usage'] as const) {
      const call = createSettingsCommandCall(
        defaultTab,
        {
          loadIDEStatus,
          loadModelDisplay,
          loadPrimaryStatus,
          loadSandboxStatus,
          loadSettingsSources,
          loadSettingsDiagnostics,
          loadOutputStyleCatalog,
        },
      )
      const element = await call(onDone, context as never, 'ignored')

      expect(isValidElement(element)).toBe(true)
      if (!isValidElement<Record<string, unknown>>(element)) {
        throw new Error('expected Settings presentation element')
      }
      expect(element.type).toBe(SettingsPanel)
      expect(element.props).toEqual({
        onClose: onDone,
        context,
        defaultTab,
        loadIDEStatus,
        loadModelDisplay,
        loadPrimaryStatus,
        loadSandboxStatus,
        loadSettingsSources,
        loadSettingsDiagnostics,
        loadOutputStyleCatalog,
      })
    }
  })

  test('has no Bootstrap or Settings runtime imports', async () => {
    const source = await Bun.file(
      new URL('./settings.tsx', import.meta.url),
    ).text()
    const importPaths = new Bun.Transpiler({ loader: 'tsx' })
      .scanImports(source)
      .map(imported => imported.path)

    expect(importPaths.some(path => path.includes('/bootstrap/'))).toBe(false)
    expect(importPaths).not.toContain('../../constants/outputStyles.js')
    expect(importPaths).not.toContain('../../utils/cwd.js')
  })

  test('does not eagerly call Status loaders', async () => {
    const calls: string[] = []
    const loadIDEStatus = () => {
      calls.push('ide')
      throw new Error('IDE status should remain lazy')
    }
    const loadModelDisplay = () => {
      calls.push('model')
      throw new Error('model display should remain lazy')
    }
    const loadPrimaryStatus = () => {
      calls.push('primary')
      throw new Error('primary status should remain lazy')
    }
    const loadSandboxStatus = () => {
      calls.push('sandbox')
      throw new Error('sandbox status should remain lazy')
    }
    const loadSettingsSources = () => {
      calls.push('settings-sources')
      throw new Error('Settings sources should remain lazy')
    }
    const call = createSettingsCommandCall('Config', {
      loadIDEStatus,
      loadModelDisplay,
      loadPrimaryStatus,
      loadSandboxStatus,
      loadSettingsSources,
      loadSettingsDiagnostics: async () => [],
      loadOutputStyleCatalog: async () => ({ default: null }),
    })

    const element = await call(() => {}, {} as never, '')

    expect(isValidElement(element)).toBe(true)
    expect(calls).toEqual([])
  })
})
