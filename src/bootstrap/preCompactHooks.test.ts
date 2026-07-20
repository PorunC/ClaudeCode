import { expect, test } from 'bun:test'
import { executePreCompactHooks } from './preCompactHooks.js'

test('PreCompact Hook facade preserves signature and composition boundaries', async () => {
  const compatibility = await import('../utils/hooks.js')
  expect(compatibility.executePreCompactHooks).toBe(executePreCompactHooks)
  expect(executePreCompactHooks.length).toBe(2)

  const [
    applicationSource,
    bootstrapSource,
    facadeSource,
    compactServiceSource,
    compactCommandSource,
  ] = await Promise.all([
    Bun.file(
      new URL(
        '../application/hooks/runPreCompactHooks.ts',
        import.meta.url,
      ),
    ).text(),
    Bun.file(new URL('./preCompactHooks.ts', import.meta.url)).text(),
    Bun.file(new URL('../utils/hooks.ts', import.meta.url)).text(),
    Bun.file(
      new URL('../services/compact/compactCore.ts', import.meta.url),
    ).text(),
    Bun.file(
      new URL('../commands/compact/compact.ts', import.meta.url),
    ).text(),
  ])

  expect(applicationSource).not.toContain('/bootstrap/')
  expect(applicationSource).not.toContain('/infrastructure/')
  expect(applicationSource).not.toContain('/utils/')
  expect(applicationSource).not.toContain('/entrypoints/')
  expect(applicationSource).not.toContain('process.')
  expect(applicationSource).not.toContain('Bun.')

  expect(bootstrapSource).toContain(
    '/application/hooks/runPreCompactHooks.js',
  )
  expect(bootstrapSource).toContain("from './baseHookInput.js'")
  expect(bootstrapSource).toContain("from './hooksOutsideRepl.js'")
  expect(bootstrapSource).toContain(
    'defaultTimeoutMs: DEFAULT_HOOK_EXECUTION_TIMEOUT_MS',
  )

  expect(facadeSource).toContain("from '../bootstrap/preCompactHooks.js'")
  expect(facadeSource).not.toContain(
    'export async function executePreCompactHooks(',
  )
  expect(facadeSource).not.toContain('PreCompactHookInput')
  const compactServiceImport = compactServiceSource
    .split('\n')
    .find(line => line.includes('preCompactHooks.js'))
  const compactCommandImport = compactCommandSource
    .split('\n')
    .find(line => line.includes('preCompactHooks.js'))
  expect(compactServiceImport).toContain('../../bootstrap/')
  expect(compactServiceImport).not.toContain('../../utils/')
  expect(compactCommandImport).toContain('../../bootstrap/')
  expect(compactCommandImport).not.toContain('../../utils/')
})
