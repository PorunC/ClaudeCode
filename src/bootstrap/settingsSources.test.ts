import { expect, test } from 'bun:test'
import { loadSettingsSources } from './settingsSources.js'

test('binds Settings source loading at Bootstrap', async () => {
  expect(loadSettingsSources.length).toBe(0)

  const [applicationSource, bootstrapSource, infrastructureSource] =
    await Promise.all([
      Bun.file(
        new URL(
          '../application/status/loadSettingsSources.ts',
          import.meta.url,
        ),
      ).text(),
      Bun.file(new URL('./settingsSources.ts', import.meta.url)).text(),
      Bun.file(
        new URL(
          '../infrastructure/status/settingsSourceReaders.ts',
          import.meta.url,
        ),
      ).text(),
    ])

  expect(bootstrapSource).toContain('createLoadSettingsSourcesUseCase')
  expect(bootstrapSource).toContain('settingsSourceReaders')
  expect(bootstrapSource).toContain('/infrastructure/status/')
  expect(applicationSource).not.toContain('/utils/')
  expect(applicationSource).not.toContain('/infrastructure/')
  expect(applicationSource).not.toContain('/presentation/')
  expect(applicationSource).not.toContain('/bootstrap/')
  expect(infrastructureSource).not.toContain('/presentation/')
})
