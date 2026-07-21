import { expect, test } from 'bun:test'
import { isValidElement } from 'react'
import { loadOutputStyleCatalog } from '../../bootstrap/outputStyleCatalog.js'
import { loadSettingsDiagnostics } from '../../bootstrap/settingsDiagnostics.js'
import { loadSettingsIDEStatus } from '../../bootstrap/settingsIdeStatus.js'
import { loadSettingsModelDisplay } from '../../bootstrap/settingsModelDisplay.js'
import { loadSettingsPrimaryStatus } from '../../bootstrap/settingsPrimaryStatus.js'
import { loadSettingsSandboxStatus } from '../../bootstrap/settingsSandboxStatus.js'
import { loadSettingsSources } from '../../bootstrap/settingsSources.js'
import { Settings } from './Settings.js'
import { SettingsPanel } from './SettingsPanel.js'

test('Settings compatibility facade preserves legacy props and composition', () => {
  const onClose = () => {}
  const context = { marker: 'settings-context' }
  const element = Settings({
    onClose,
    context: context as never,
    defaultTab: 'Config',
  })

  expect(isValidElement(element)).toBe(true)
  if (!isValidElement<Record<string, unknown>>(element)) {
    throw new Error('expected Settings core element')
  }
  expect(element.type).toBe(SettingsPanel)
  expect(element.props).toEqual({
    onClose,
    context,
    defaultTab: 'Config',
    loadIDEStatus: loadSettingsIDEStatus,
    loadModelDisplay: loadSettingsModelDisplay,
    loadPrimaryStatus: loadSettingsPrimaryStatus,
    loadSandboxStatus: loadSettingsSandboxStatus,
    loadSettingsSources,
    loadSettingsDiagnostics,
    loadOutputStyleCatalog,
  })
})
