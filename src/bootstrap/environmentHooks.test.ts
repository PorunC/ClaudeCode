import { expect, test } from 'bun:test'
import {
  executeCwdChangedHooks,
  executeFileChangedHooks,
} from './environmentHooks.js'

test('environment Hook facade preserves signatures and composition', async () => {
  const compatibility = await import('../utils/hooks.js')
  expect(compatibility.executeCwdChangedHooks).toBe(executeCwdChangedHooks)
  expect(compatibility.executeFileChangedHooks).toBe(executeFileChangedHooks)
  expect(executeCwdChangedHooks.length).toBe(2)
  expect(executeFileChangedHooks.length).toBe(2)

  const [applicationSource, domainSource, bootstrapSource, facadeSource, watcherSource] =
    await Promise.all([
      Bun.file(
        new URL('../application/hooks/runEnvironmentHooks.ts', import.meta.url),
      ).text(),
      Bun.file(
        new URL('../domain/hooks/environmentHookResults.ts', import.meta.url),
      ).text(),
      Bun.file(new URL('./environmentHooks.ts', import.meta.url)).text(),
      Bun.file(new URL('../utils/hooks.ts', import.meta.url)).text(),
      Bun.file(
        new URL('../utils/hooks/fileChangedWatcher.ts', import.meta.url),
      ).text(),
    ])

  expect(domainSource).not.toContain('/application/')
  expect(domainSource).not.toContain('/bootstrap/')
  expect(domainSource).not.toContain('/infrastructure/')
  expect(domainSource).not.toContain('/utils/')
  expect(domainSource).not.toContain('process.')
  expect(domainSource).not.toContain('Bun.')

  expect(applicationSource).toContain(
    '/domain/hooks/environmentHookResults.js',
  )
  expect(applicationSource).not.toContain('/bootstrap/')
  expect(applicationSource).not.toContain('/infrastructure/')
  expect(applicationSource).not.toContain('/utils/')
  expect(applicationSource).not.toContain('process.')
  expect(applicationSource).not.toContain('Bun.')

  expect(bootstrapSource).toContain(
    '/application/hooks/runEnvironmentHooks.js',
  )
  expect(bootstrapSource).toContain("from './baseHookInput.js'")
  expect(bootstrapSource).toContain("from './hooksOutsideRepl.js'")
  expect(bootstrapSource).toContain('/utils/sessionEnvironment.js')
  expect(bootstrapSource).toContain(
    'defaultTimeoutMs: DEFAULT_HOOK_EXECUTION_TIMEOUT_MS',
  )

  expect(facadeSource).toContain("from '../bootstrap/environmentHooks.js'")
  expect(facadeSource).not.toContain('function executeEnvHooks(')
  expect(facadeSource).not.toContain('export function executeCwdChangedHooks(')
  expect(facadeSource).not.toContain('export function executeFileChangedHooks(')
  expect(facadeSource).not.toContain('invalidateSessionEnvCache')
  expect(facadeSource).not.toContain('CwdChangedHookInput')
  expect(facadeSource).not.toContain('FileChangedHookInput')
  expect(watcherSource).toContain(
    "../../bootstrap/environmentHooks.js",
  )
  expect(watcherSource).toContain(
    "../../application/hooks/runHooksOutsideRepl.js",
  )
  expect(watcherSource).not.toContain("from '../hooks.js'")
})
