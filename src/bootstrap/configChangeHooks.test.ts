import { expect, test } from 'bun:test'
import { executeConfigChangeHooks } from './configChangeHooks.js'

test('ConfigChange Hook facade preserves signature and composition', async () => {
  const compatibility = await import('../utils/hooks.js')
  expect(compatibility.executeConfigChangeHooks).toBe(
    executeConfigChangeHooks,
  )
  expect(executeConfigChangeHooks.length).toBe(2)

  const [
    applicationSource,
    domainSource,
    bootstrapSource,
    facadeSource,
    deferredSource,
    settingsDetectorSource,
    skillDetectorSource,
  ] = await Promise.all([
    Bun.file(
      new URL('../application/hooks/runConfigChangeHooks.ts', import.meta.url),
    ).text(),
    Bun.file(
      new URL('../domain/settings/configChange.ts', import.meta.url),
    ).text(),
    Bun.file(new URL('./configChangeHooks.ts', import.meta.url)).text(),
    Bun.file(new URL('../utils/hooks.ts', import.meta.url)).text(),
    Bun.file(new URL('./deferredPrefetches.ts', import.meta.url)).text(),
    Bun.file(
      new URL('../utils/settings/changeDetector.ts', import.meta.url),
    ).text(),
    Bun.file(
      new URL('../utils/skills/skillChangeDetector.ts', import.meta.url),
    ).text(),
  ])

  expect(domainSource).not.toContain('/application/')
  expect(domainSource).not.toContain('/bootstrap/')
  expect(domainSource).not.toContain('/infrastructure/')
  expect(domainSource).not.toContain('/utils/')
  expect(domainSource).not.toContain('process.')
  expect(domainSource).not.toContain('Bun.')

  expect(applicationSource).toContain('/domain/settings/configChange.js')
  expect(applicationSource).not.toContain('/bootstrap/')
  expect(applicationSource).not.toContain('/infrastructure/')
  expect(applicationSource).not.toContain('/utils/')
  expect(applicationSource).not.toContain('process.')
  expect(applicationSource).not.toContain('Bun.')

  expect(bootstrapSource).toContain(
    '/application/hooks/runConfigChangeHooks.js',
  )
  expect(bootstrapSource).toContain("from './baseHookInput.js'")
  expect(bootstrapSource).toContain("from './hooksOutsideRepl.js'")
  expect(bootstrapSource).toContain(
    'defaultTimeoutMs: DEFAULT_HOOK_EXECUTION_TIMEOUT_MS',
  )

  expect(facadeSource).toContain("from '../bootstrap/configChangeHooks.js'")
  expect(facadeSource).not.toContain(
    'export async function executeConfigChangeHooks(',
  )
  expect(facadeSource).not.toContain('ConfigChangeHookInput')
  expect(deferredSource).toContain("from './configChangeHooks.js'")
  expect(settingsDetectorSource).toContain(
    "from '../../bootstrap/configChangeHooks.js'",
  )
  expect(skillDetectorSource).toContain(
    "from '../../bootstrap/configChangeHooks.js'",
  )
})
