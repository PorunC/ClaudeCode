import { describe, expect, test } from 'bun:test'
import { isValidElement } from 'react'
import { SettingsPanel } from '../../components/Settings/SettingsPanel.js'
import type { OutputStyleCatalog } from '../settings/OutputStylePicker.js'
import { createSettingsCommandCall } from './settings.js'

describe('Settings command presentation', () => {
  test('constructs each established tab with the injected Settings loaders', async () => {
    const loadAuthStatus = () => ({
      account: { accountInfo: undefined, isDemo: false },
      apiProvider: { apiProvider: 'firstParty' as const },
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
          loadAuthStatus,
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
        loadAuthStatus,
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
})
