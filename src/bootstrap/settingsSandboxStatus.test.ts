import { expect, test } from 'bun:test'
import { loadSettingsSandboxStatus } from './settingsSandboxStatus.js'

test('keeps the ant-only sandbox gate in Bootstrap', async () => {
  expect(loadSettingsSandboxStatus()).toBeNull()

  const [applicationSource, bootstrapSource, infrastructureSource] =
    await Promise.all([
      Bun.file(
        new URL(
          '../application/status/loadSandboxStatus.ts',
          import.meta.url,
        ),
      ).text(),
      Bun.file(new URL('./settingsSandboxStatus.ts', import.meta.url)).text(),
      Bun.file(
        new URL(
          '../infrastructure/status/sandboxStatus.ts',
          import.meta.url,
        ),
      ).text(),
    ])

  expect(bootstrapSource).toContain('if ("external" !== \'ant\') return null')
  expect(bootstrapSource.indexOf('if ("external"')).toBeLessThan(
    bootstrapSource.indexOf('return loadAvailableSandboxStatus()'),
  )
  expect(bootstrapSource).toContain('createLoadSandboxStatusUseCase')
  expect(bootstrapSource).toContain('/infrastructure/status/sandboxStatus.js')
  expect(applicationSource).not.toContain('"external"')
  expect(applicationSource).not.toContain('/bootstrap/')
  expect(applicationSource).not.toContain('/infrastructure/')
  expect(applicationSource).not.toContain('/presentation/')
  expect(infrastructureSource).not.toContain('"external"')
})
