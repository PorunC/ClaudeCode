import { expect, test } from 'bun:test'
import { authStatus as legacyAuthStatus } from '../cli/handlers/auth.js'
import { authStatus } from './authStatusCommand.js'

test('composes auth status command and preserves the CLI facade', async () => {
  expect(legacyAuthStatus).toBe(authStatus)
  expect(authStatus.length).toBe(1)

  const [applicationSource, bootstrapSource, handlerSource, presentationSource] =
    await Promise.all([
      Bun.file(
        new URL(
          '../application/auth/queryAuthStatus.ts',
          import.meta.url,
        ),
      ).text(),
      Bun.file(new URL('./authStatusCommand.ts', import.meta.url)).text(),
      Bun.file(new URL('../cli/handlers/auth.ts', import.meta.url)).text(),
      Bun.file(
        new URL('../presentation/auth/status.ts', import.meta.url),
      ).text(),
    ])

  expect(bootstrapSource).toContain('createQueryAuthStatusUseCase')
  expect(bootstrapSource).toContain('createAuthStatusCommand')
  expect(bootstrapSource).toContain('authStatusSourceReaders')
  expect(bootstrapSource).toContain('loadSettingsAuthStatus')
  expect(handlerSource).toContain('/bootstrap/authStatusCommand.js')
  expect(handlerSource).not.toContain('buildAccountProperties')
  expect(handlerSource).not.toContain('buildAPIProviderProperties')
  expect(applicationSource).not.toContain('process.')
  expect(presentationSource).not.toContain('process.')
})
