import { expect, test } from 'bun:test'
import { executePostCompactHooks } from './postCompactHooks.js'

test('PostCompact Hook facade preserves signature and composition boundaries', async () => {
  const compatibility = await import('../utils/hooks.js')
  expect(compatibility.executePostCompactHooks).toBe(executePostCompactHooks)
  expect(executePostCompactHooks.length).toBe(2)

  const [applicationSource, bootstrapSource, facadeSource, compactSource] =
    await Promise.all([
      Bun.file(
        new URL(
          '../application/hooks/runPostCompactHooks.ts',
          import.meta.url,
        ),
      ).text(),
      Bun.file(new URL('./postCompactHooks.ts', import.meta.url)).text(),
      Bun.file(new URL('../utils/hooks.ts', import.meta.url)).text(),
      Bun.file(
        new URL('../services/compact/compactCore.ts', import.meta.url),
      ).text(),
    ])

  expect(applicationSource).not.toContain('/bootstrap/')
  expect(applicationSource).not.toContain('/infrastructure/')
  expect(applicationSource).not.toContain('/utils/')
  expect(applicationSource).not.toContain('/entrypoints/')
  expect(applicationSource).not.toContain('process.')
  expect(applicationSource).not.toContain('Bun.')

  expect(bootstrapSource).toContain(
    '/application/hooks/runPostCompactHooks.js',
  )
  expect(bootstrapSource).toContain("from './baseHookInput.js'")
  expect(bootstrapSource).toContain("from './hooksOutsideRepl.js'")
  expect(bootstrapSource).toContain(
    'defaultTimeoutMs: DEFAULT_HOOK_EXECUTION_TIMEOUT_MS',
  )

  expect(facadeSource).toContain("from '../bootstrap/postCompactHooks.js'")
  expect(facadeSource).not.toContain(
    'export async function executePostCompactHooks(',
  )
  expect(facadeSource).not.toContain('PostCompactHookInput')
  const compactImport = compactSource
    .split('\n')
    .find(line => line.includes('postCompactHooks.js'))
  expect(compactImport).toContain('../../bootstrap/')
  expect(compactImport).not.toContain('../../utils/')
})
