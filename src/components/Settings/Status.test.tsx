import { expect, test } from 'bun:test'
import { isValidElement } from 'react'
import { loadSettingsAuthStatus } from '../../bootstrap/settingsAuthStatus.js'
import { loadSettingsDiagnostics } from '../../bootstrap/settingsDiagnostics.js'
import { buildDiagnostics, Status } from './Status.js'
import { StatusPanel } from './StatusPanel.js'

test('Status compatibility facade preserves production loading', async () => {
  const context = { marker: 'status-context' }
  const diagnosticsPromise = Promise.resolve([])
  const element = Status({
    context: context as never,
    diagnosticsPromise,
  })

  expect(buildDiagnostics).toBe(loadSettingsDiagnostics)
  expect(isValidElement(element)).toBe(true)
  if (!isValidElement<Record<string, unknown>>(element)) {
    throw new Error('expected Status core element')
  }
  expect(element.type).toBe(StatusPanel)
  expect(element.props).toEqual({
    context,
    diagnosticsPromise,
    loadAuthStatus: loadSettingsAuthStatus,
  })

  const source = await Bun.file(
    new URL('./StatusPanel.tsx', import.meta.url),
  ).text()
  expect(source).toContain('loadAuthStatus()')
  expect(source).toContain('formatAccountStatusProperties')
  expect(source).toContain('formatAPIProviderStatusProperties')
  expect(source).not.toContain('buildAccountProperties')
  expect(source).not.toContain('buildAPIProviderProperties')
  expect(source).not.toContain('/infrastructure/status/')
  expect(source).not.toContain('/bootstrap/settingsAuthStatus.js')
})
