import { expect, test } from 'bun:test'
import {
  executeElicitationHooks,
  executeElicitationResultHooks,
} from './elicitationHooks.js'

test('Elicitation Hook facade preserves signatures and composition boundaries', async () => {
  const compatibility = await import('../utils/hooks.js')
  expect(compatibility.executeElicitationHooks).toBe(executeElicitationHooks)
  expect(compatibility.executeElicitationResultHooks).toBe(
    executeElicitationResultHooks,
  )
  expect(executeElicitationHooks.length).toBe(1)
  expect(executeElicitationResultHooks.length).toBe(1)

  const [applicationSource, bootstrapSource, facadeSource, handlerSource] =
    await Promise.all([
      Bun.file(
        new URL(
          '../application/hooks/runElicitationHooks.ts',
          import.meta.url,
        ),
      ).text(),
      Bun.file(new URL('./elicitationHooks.ts', import.meta.url)).text(),
      Bun.file(new URL('../utils/hooks.ts', import.meta.url)).text(),
      Bun.file(
        new URL('../services/mcp/elicitationHandler.ts', import.meta.url),
      ).text(),
    ])

  expect(applicationSource).toContain(
    '/domain/hooks/hookOutputInterpretation.js',
  )
  expect(applicationSource).not.toContain('/bootstrap/')
  expect(applicationSource).not.toContain('/infrastructure/')
  expect(applicationSource).not.toContain('/utils/')
  expect(applicationSource).not.toContain('@modelcontextprotocol')
  expect(applicationSource).not.toContain('process.')
  expect(applicationSource).not.toContain('Bun.')

  expect(bootstrapSource).toContain(
    '/application/hooks/runElicitationHooks.js',
  )
  expect(bootstrapSource).toContain("from './baseHookInput.js'")
  expect(bootstrapSource).toContain("from './elicitationHookOutput.js'")
  expect(bootstrapSource).toContain("from './hooksOutsideRepl.js'")
  expect(bootstrapSource).toContain(
    'defaultTimeoutMs: DEFAULT_HOOK_EXECUTION_TIMEOUT_MS',
  )

  expect(facadeSource).toContain("from '../bootstrap/elicitationHooks.js'")
  expect(facadeSource).not.toContain(
    'async function executeElicitationHooks(',
  )
  expect(facadeSource).not.toContain(
    'async function executeElicitationResultHooks(',
  )
  expect(facadeSource).not.toContain('ElicitationHookInput')
  expect(facadeSource).not.toContain('ElicitationResultHookInput')

  expect(handlerSource).toContain('../../bootstrap/elicitationHooks.js')
  expect(handlerSource).toContain('{ executeNotificationHooks }')
  expect(handlerSource).toContain('../../utils/hooks.js')
})
