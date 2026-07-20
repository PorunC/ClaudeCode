import { expect, test } from 'bun:test'
import { getSessionEndHookTimeoutMs as compatibilityTimeoutReader } from '../utils/hooks.js'
import { getSessionEndHookTimeoutMs } from './sessionEndHookTimeout.js'

test('SessionEnd timeout facade preserves signature and boundaries', async () => {
  expect(getSessionEndHookTimeoutMs.length).toBe(0)
  expect(compatibilityTimeoutReader).toBe(getSessionEndHookTimeoutMs)

  const environmentKey = 'CLAUDE_CODE_SESSIONEND_HOOKS_TIMEOUT_MS'
  const originalOverride = process.env[environmentKey]
  try {
    process.env[environmentKey] = '27ms'
    expect(getSessionEndHookTimeoutMs()).toBe(27)
    process.env[environmentKey] = '-1'
    expect(getSessionEndHookTimeoutMs()).toBe(1500)
  } finally {
    if (originalOverride === undefined) delete process.env[environmentKey]
    else process.env[environmentKey] = originalOverride
  }

  const [domainSource, infrastructureSource, bootstrapSource, facadeSource] =
    await Promise.all([
      Bun.file(
        new URL('../domain/hooks/sessionEndTimeout.ts', import.meta.url),
      ).text(),
      Bun.file(
        new URL(
          '../infrastructure/environment/sessionEndHookTimeout.ts',
          import.meta.url,
        ),
      ).text(),
      Bun.file(new URL('./sessionEndHookTimeout.ts', import.meta.url)).text(),
      Bun.file(new URL('../utils/hooks.ts', import.meta.url)).text(),
    ])

  expect(domainSource).not.toContain('/bootstrap/')
  expect(domainSource).not.toContain('/infrastructure/')
  expect(domainSource).not.toContain('process.')
  expect(domainSource).not.toContain('Bun.')
  expect(infrastructureSource).not.toContain('/bootstrap/')
  expect(infrastructureSource).toContain(
    'CLAUDE_CODE_SESSIONEND_HOOKS_TIMEOUT_MS',
  )
  expect(bootstrapSource).toContain('/domain/hooks/sessionEndTimeout.js')
  expect(bootstrapSource).toContain(
    '/infrastructure/environment/sessionEndHookTimeout.js',
  )
  expect(facadeSource).toContain(
    "from '../bootstrap/sessionEndHookTimeout.js'",
  )
  expect(facadeSource).not.toContain(
    'export function getSessionEndHookTimeoutMs()',
  )
  expect(facadeSource).not.toContain(
    'CLAUDE_CODE_SESSIONEND_HOOKS_TIMEOUT_MS',
  )
})
