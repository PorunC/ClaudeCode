import { expect, test } from 'bun:test'
import { loadSettingsModelDisplay } from './settingsModelDisplay.js'

test('binds Settings model display loading at Bootstrap', async () => {
  expect(loadSettingsModelDisplay.length).toBe(1)

  const [applicationSource, bootstrapSource, infrastructureSource] =
    await Promise.all([
      Bun.file(
        new URL(
          '../application/status/loadModelDisplay.ts',
          import.meta.url,
        ),
      ).text(),
      Bun.file(new URL('./settingsModelDisplay.ts', import.meta.url)).text(),
      Bun.file(
        new URL(
          '../infrastructure/status/modelDisplayReaders.ts',
          import.meta.url,
        ),
      ).text(),
    ])

  expect(bootstrapSource).toContain('createLoadModelDisplayUseCase')
  expect(bootstrapSource).toContain('modelDisplayReaders')
  expect(bootstrapSource).toContain('/infrastructure/status/')
  expect(applicationSource).not.toContain('/utils/')
  expect(applicationSource).not.toContain('/infrastructure/')
  expect(applicationSource).not.toContain('/presentation/')
  expect(applicationSource).not.toContain('/bootstrap/')
  expect(applicationSource).not.toContain('process.')
  expect(infrastructureSource).not.toContain('/presentation/')
})
