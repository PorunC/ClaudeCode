import { describe, expect, test } from 'bun:test'
import { isValidElement } from 'react'
import { SettingsPanel } from '../../components/Settings/SettingsPanel.js'
import type { OutputStyleCatalog } from '../settings/OutputStylePicker.js'
import { createSettingsCommandCall } from './settings.js'

describe('Settings command presentation', () => {
  test('constructs each established tab with the injected Settings loaders', async () => {
    const loadPrimaryStatus = () => ({
      sessionId: 'session-123',
      sessionTitle: undefined,
      cwd: '/workspace',
      authStatus: {
        account: { accountInfo: undefined, isDemo: false },
        apiProvider: { apiProvider: 'firstParty' as const },
      },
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
          loadPrimaryStatus,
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
        loadPrimaryStatus,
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

  test('does not eagerly call the primary status loader', async () => {
    let calls = 0
    const loadPrimaryStatus = () => {
      calls += 1
      throw new Error('primary status should remain lazy')
    }
    const call = createSettingsCommandCall('Config', {
      loadPrimaryStatus,
      loadSettingsDiagnostics: async () => [],
      loadOutputStyleCatalog: async () => ({ default: null }),
    })

    const element = await call(() => {}, {} as never, '')

    expect(isValidElement(element)).toBe(true)
    expect(calls).toBe(0)
  })
})
