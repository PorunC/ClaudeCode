import { expect, test } from 'bun:test'
import { isValidElement } from 'react'
import { loadSettingsDiagnostics } from '../../bootstrap/settingsDiagnostics.js'
import { loadSettingsPrimaryStatus } from '../../bootstrap/settingsPrimaryStatus.js'
import { loadSettingsSandboxStatus } from '../../bootstrap/settingsSandboxStatus.js'
import { loadSettingsSources } from '../../bootstrap/settingsSources.js'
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
    loadSandboxStatus: loadSettingsSandboxStatus,
    loadSettingsSources,
  })

  const source = await Bun.file(
    new URL('./StatusPanel.tsx', import.meta.url),
  ).text()
  expect(source).toContain('loadPrimaryStatus()')
  expect(source).toContain('formatAccountStatusProperties')
  expect(source).toContain('formatAPIProviderStatusProperties')
  expect(source).toContain(
    'formatSandboxStatusProperties(loadSandboxStatus())',
  )
  expect(source).toContain(
    'formatSettingsSourceProperties(loadSettingsSources())',
  )
  expect(source).not.toContain('buildAccountProperties')
  expect(source).not.toContain('buildAPIProviderProperties')
  expect(source).not.toContain('buildSandboxProperties')
  expect(source).not.toContain('buildSettingSourcesProperties')
  expect(source).not.toContain('SandboxManager')
  expect(source).not.toContain('/infrastructure/status/')
  expect(source).not.toContain('/bootstrap/state.js')
  expect(source).not.toContain('/bootstrap/settingsPrimaryStatus.js')
  expect(source).not.toContain('/bootstrap/settingsSandboxStatus.js')
  expect(source).not.toContain('/bootstrap/settingsSources.js')
  expect(source).not.toContain('/application/session/sessionMetadataStore.js')
  expect(source).not.toContain('/utils/cwd.js')
  expect(source).not.toContain('/utils/sandbox/')
  expect(source).not.toContain('/utils/settings/')
  expect(source).not.toContain('sessionStorage.js')

  const secondarySection = source.slice(
    source.indexOf('function buildSecondarySection'),
    source.indexOf('function PropertyValue'),
  )
  expect(secondarySection.indexOf('buildMcpProperties')).toBeLessThan(
    secondarySection.indexOf('formatSandboxStatusProperties'),
  )
  expect(
    secondarySection.indexOf('formatSandboxStatusProperties'),
  ).toBeLessThan(
    secondarySection.indexOf('formatSettingsSourceProperties'),
  )
  expect(source).toContain(
    'secondarySectionCache.loadSandboxStatus !== loadSandboxStatus',
  )
  expect(source).toContain(
    'secondarySectionCache.loadSettingsSources !== loadSettingsSources',
  )
})
