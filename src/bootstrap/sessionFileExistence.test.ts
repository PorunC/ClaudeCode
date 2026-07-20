import { expect, test } from 'bun:test'
import {
  getProjectDir as compatibilityGetProjectDir,
  sessionIdExists as compatibilitySessionIdExists,
} from '../utils/sessionStorage.js'
import { getProjectDir } from '../infrastructure/session/sessionPaths.js'
import { sessionIdExists } from './sessionFileExistence.js'

test('session file existence facades preserve signatures and boundaries', async () => {
  expect(sessionIdExists.length).toBe(1)
  expect(compatibilitySessionIdExists).toBe(sessionIdExists)
  expect(compatibilityGetProjectDir).toBe(getProjectDir)

  const [bootstrapSource, infrastructureSource, initSource, mainSource] =
    await Promise.all([
      Bun.file(new URL('./sessionFileExistence.ts', import.meta.url)).text(),
      Bun.file(
        new URL(
          '../infrastructure/session/sessionFileExistence.ts',
          import.meta.url,
        ),
      ).text(),
      Bun.file(new URL('../entrypoints/init.ts', import.meta.url)).text(),
      Bun.file(new URL('../main.tsx', import.meta.url)).text(),
    ])

  expect(bootstrapSource).not.toContain('sessionStorage')
  expect(bootstrapSource).toContain('/infrastructure/session/')
  expect(infrastructureSource).not.toContain('/bootstrap/')
  expect(infrastructureSource).not.toContain('sessionStorage')
  expect(initSource).toContain('/bootstrap/sessionFileExistence.js')
  expect(mainSource).toContain('/bootstrap/sessionFileExistence.js')
})
