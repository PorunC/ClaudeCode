import { expect, test } from 'bun:test'
import { loadSettingsAuthStatus } from './settingsAuthStatus.js'

test('binds Settings auth status loading at Bootstrap', async () => {
  expect(loadSettingsAuthStatus.length).toBe(0)

  const [applicationSource, bootstrapSource] = await Promise.all([
    Bun.file(
      new URL(
        '../application/status/loadAuthStatus.ts',
        import.meta.url,
      ),
    ).text(),
    Bun.file(new URL('./settingsAuthStatus.ts', import.meta.url)).text(),
  ])

  expect(bootstrapSource).toContain('createLoadAuthStatusUseCase')
  expect(bootstrapSource).toContain('/infrastructure/status/authStatus.js')
  expect(applicationSource).not.toContain('/infrastructure/')
  expect(applicationSource).not.toContain('/presentation/')
  expect(applicationSource).not.toContain('process.')
})
