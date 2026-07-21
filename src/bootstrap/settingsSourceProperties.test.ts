import { expect, test } from 'bun:test'
import { buildSettingSourcesProperties as legacyBuildSettingSourcesProperties } from '../utils/status.js'
import { buildSettingSourcesProperties } from './settingsSourceProperties.js'

test('preserves the legacy Settings source property facade', async () => {
  expect(legacyBuildSettingSourcesProperties).toBe(
    buildSettingSourcesProperties,
  )

  const [bootstrapSource, utilitySource] = await Promise.all([
    Bun.file(new URL('./settingsSourceProperties.ts', import.meta.url)).text(),
    Bun.file(new URL('../utils/status.tsx', import.meta.url)).text(),
  ])

  expect(bootstrapSource).toContain('loadSettingsSources()')
  expect(bootstrapSource).toContain('formatSettingsSourceProperties')
  expect(utilitySource).toContain(
    "from '../bootstrap/settingsSourceProperties.js'",
  )
  expect(utilitySource).not.toContain('getEnabledSettingSources')
  expect(utilitySource).not.toContain('getSettingsForSource')
  expect(utilitySource).not.toContain('getPolicySettingsOrigin')
  expect(utilitySource).not.toContain('getManagedFileSettingsPresence')
})
