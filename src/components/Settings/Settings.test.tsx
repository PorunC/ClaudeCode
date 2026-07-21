import { expect, test } from 'bun:test'
import { isValidElement } from 'react'
import { loadOutputStyleCatalog } from '../../bootstrap/outputStyleCatalog.js'
import { loadSettingsAuthStatus } from '../../bootstrap/settingsAuthStatus.js'
import { loadSettingsDiagnostics } from '../../bootstrap/settingsDiagnostics.js'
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
    loadAuthStatus: loadSettingsAuthStatus,
    loadSettingsDiagnostics,
    loadOutputStyleCatalog,
  })
})
