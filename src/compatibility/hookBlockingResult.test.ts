import { expect, test } from 'bun:test'
import { hasBlockingResult } from '../application/hooks/hasBlockingResult.js'

test('Hook blocking predicate preserves its compatibility facade', async () => {
  const facade = await import('../utils/hooks.js')
  const [
    applicationSource,
    facadeSource,
    detectorSource,
    architectureSource,
  ] = await Promise.all([
    Bun.file(
      new URL('../application/hooks/hasBlockingResult.ts', import.meta.url),
    ).text(),
    Bun.file(new URL('../utils/hooks.ts', import.meta.url)).text(),
    Bun.file(
      new URL('../utils/skills/skillChangeDetector.ts', import.meta.url),
    ).text(),
    Bun.file(new URL('../../scripts/check-architecture.ts', import.meta.url)).text(),
  ])

  expect(facade.hasBlockingResult).toBe(hasBlockingResult)
  expect(hasBlockingResult.length).toBe(1)
  expect(applicationSource).not.toContain('/bootstrap/')
  expect(applicationSource).not.toContain('/infrastructure/')
  expect(applicationSource).not.toContain('/utils/')
  expect(applicationSource).not.toContain('/entrypoints/')
  expect(applicationSource).not.toContain('process.')
  expect(applicationSource).not.toContain('Bun.')
  expect(facadeSource).toContain(
    "from '../application/hooks/hasBlockingResult.js'",
  )
  expect(facadeSource).not.toContain('export function hasBlockingResult(')
  expect(detectorSource).toContain(
    '/application/hooks/hasBlockingResult.js',
  )
  expect(detectorSource).not.toContain("from '../hooks.js'")
  expect(architectureSource).toContain(
    "['hasBlockingResult', 'application/hooks/hasBlockingResult.ts']",
  )
})
