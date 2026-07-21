import { expect, test } from 'bun:test'
import { loadSettingsPrimaryStatus } from './settingsPrimaryStatus.js'

test('binds Settings primary status loading at Bootstrap', async () => {
  expect(loadSettingsPrimaryStatus.length).toBe(0)

  const [applicationSource, bootstrapSource] = await Promise.all([
    Bun.file(
      new URL(
        '../application/status/loadSettingsPrimaryStatus.ts',
        import.meta.url,
      ),
    ).text(),
    Bun.file(new URL('./settingsPrimaryStatus.ts', import.meta.url)).text(),
  ])

  expect(bootstrapSource).toContain('createLoadSettingsPrimaryStatusUseCase')
  expect(bootstrapSource).toContain("from './state.js'")
  expect(bootstrapSource).toContain(
    '/application/session/sessionMetadataStore.js',
  )
  expect(bootstrapSource).toContain("from '../utils/cwd.js'")
  expect(bootstrapSource).toContain("from './settingsAuthStatus.js'")
  expect(bootstrapSource).toContain(
    'getSessionTitle: getActiveSessionTitle',
  )
  expect(applicationSource).not.toContain('/bootstrap/')
  expect(applicationSource).not.toContain('/infrastructure/')
  expect(applicationSource).not.toContain('/presentation/')
  expect(applicationSource).not.toContain('/utils/')
  expect(applicationSource).not.toContain('process.')
})
