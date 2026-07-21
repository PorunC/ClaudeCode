import { expect, test } from 'bun:test'
import { loadOutputStyleCatalog } from './outputStyleCatalog.js'

test('composes output style catalog loading at Bootstrap', async () => {
  const [applicationSource, bootstrapSource] = await Promise.all([
    Bun.file(
      new URL(
        '../application/outputStyles/loadOutputStyleCatalog.ts',
        import.meta.url,
      ),
    ).text(),
    Bun.file(new URL('./outputStyleCatalog.ts', import.meta.url)).text(),
  ])

  expect(loadOutputStyleCatalog.length).toBe(0)
  expect(bootstrapSource).toContain(
    '/application/outputStyles/loadOutputStyleCatalog.js',
  )
  expect(bootstrapSource).toContain("from '../constants/outputStyles.js'")
  expect(bootstrapSource).toContain("from '../utils/cwd.js'")
  expect(bootstrapSource).toContain('getWorkingDirectory: getCwd')
  expect(bootstrapSource).toContain('loadForDirectory: getAllOutputStyles')
  expect(bootstrapSource).toContain('builtInCatalog: OUTPUT_STYLE_CONFIG')
  expect(applicationSource).not.toContain('/constants/outputStyles.js')
  expect(applicationSource).not.toContain('/utils/cwd.js')
  expect(applicationSource).not.toContain('process.')
  expect(applicationSource).not.toContain('Bun.')
})
