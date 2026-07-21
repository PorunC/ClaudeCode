import { expect, test } from 'bun:test'
import {
  buildAccountProperties as legacyBuildAccountProperties,
  buildAPIProviderProperties as legacyBuildAPIProviderProperties,
} from '../utils/status.js'
import {
  buildAccountProperties,
  buildAPIProviderProperties,
} from './authStatusProperties.js'

test('composes auth status readers and preserves legacy facade identities', async () => {
  expect(legacyBuildAccountProperties).toBe(buildAccountProperties)
  expect(legacyBuildAPIProviderProperties).toBe(
    buildAPIProviderProperties,
  )

  const [bootstrapSource, infrastructureSource, presentationSource] =
    await Promise.all([
      Bun.file(new URL('./authStatusProperties.ts', import.meta.url)).text(),
      Bun.file(
        new URL('../infrastructure/status/authStatus.ts', import.meta.url),
      ).text(),
      Bun.file(
        new URL(
          '../presentation/status/authStatusProperties.ts',
          import.meta.url,
        ),
      ).text(),
    ])

  expect(bootstrapSource).toContain('/infrastructure/status/authStatus.js')
  expect(bootstrapSource).toContain(
    '/presentation/status/authStatusProperties.js',
  )
  expect(infrastructureSource).not.toContain('/presentation/')
  expect(presentationSource).not.toContain('/infrastructure/')
  expect(presentationSource).not.toContain('process.')
})
