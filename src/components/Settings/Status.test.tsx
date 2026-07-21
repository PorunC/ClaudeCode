import { expect, test } from 'bun:test'
import { isValidElement } from 'react'
import { loadSettingsDiagnostics } from '../../bootstrap/settingsDiagnostics.js'
import { loadSettingsPrimaryStatus } from '../../bootstrap/settingsPrimaryStatus.js'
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
    loadPrimaryStatus: loadSettingsPrimaryStatus,
  })

  const source = await Bun.file(
    new URL('./StatusPanel.tsx', import.meta.url),
  ).text()
  expect(source).toContain('loadPrimaryStatus()')
  expect(source).toContain('formatAccountStatusProperties')
  expect(source).toContain('formatAPIProviderStatusProperties')
  expect(source).not.toContain('buildAccountProperties')
  expect(source).not.toContain('buildAPIProviderProperties')
  expect(source).not.toContain('/infrastructure/status/')
  expect(source).not.toContain('/bootstrap/state.js')
  expect(source).not.toContain('/bootstrap/settingsPrimaryStatus.js')
  expect(source).not.toContain('/application/session/sessionMetadataStore.js')
  expect(source).not.toContain('/utils/cwd.js')
  expect(source).not.toContain('sessionStorage.js')
})
