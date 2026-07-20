import { expect, test } from 'bun:test'
import { executeStopFailureHooks } from './stopFailureHooks.js'

test('StopFailure Hook facade preserves signature and composition boundaries', async () => {
  const compatibility = await import('../utils/hooks.js')
  expect(compatibility.executeStopFailureHooks).toBe(
    executeStopFailureHooks,
  )
  expect(executeStopFailureHooks.length).toBe(2)

  const [applicationSource, bootstrapSource, facadeSource, querySource] =
    await Promise.all([
      Bun.file(
        new URL(
          '../application/hooks/runStopFailureHooks.ts',
          import.meta.url,
        ),
      ).text(),
      Bun.file(new URL('./stopFailureHooks.ts', import.meta.url)).text(),
      Bun.file(new URL('../utils/hooks.ts', import.meta.url)).text(),
      Bun.file(new URL('../queryRuntime.ts', import.meta.url)).text(),
    ])

  expect(applicationSource).toContain('/domain/conversation/messageText.js')
  expect(applicationSource).not.toContain('/bootstrap/')
  expect(applicationSource).not.toContain('/infrastructure/')
  expect(applicationSource).not.toContain('/utils/')
  expect(applicationSource).not.toContain('@anthropic-ai')
  expect(applicationSource).not.toContain('Tool.js')
  expect(applicationSource).not.toContain('process.')
  expect(applicationSource).not.toContain('Bun.')

  expect(bootstrapSource).toContain(
    '/application/hooks/runStopFailureHooks.js',
  )
  expect(bootstrapSource).toContain("from './baseHookInput.js'")
  expect(bootstrapSource).toContain("from './hookAvailability.js'")
  expect(bootstrapSource).toContain("from './hooksOutsideRepl.js'")
  expect(bootstrapSource).toContain("from './state.js'")
  expect(bootstrapSource).toContain("from '../Tool.js'")
  expect(bootstrapSource).toContain(
    'defaultTimeoutMs: DEFAULT_HOOK_EXECUTION_TIMEOUT_MS',
  )

  expect(facadeSource).toContain("from '../bootstrap/stopFailureHooks.js'")
  expect(facadeSource).not.toContain(
    'async function executeStopFailureHooks(',
  )
  expect(facadeSource).not.toContain('StopFailureHookInput')
  expect(querySource).toContain('./bootstrap/stopFailureHooks.js')
  expect(querySource).not.toContain("'./utils/hooks.js'")
})
