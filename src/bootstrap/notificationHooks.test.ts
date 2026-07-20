import { expect, test } from 'bun:test'
import { executeNotificationHooks } from './notificationHooks.js'

test('Notification Hook facade preserves signature and composition boundaries', async () => {
  const compatibility = await import('../utils/hooks.js')
  expect(compatibility.executeNotificationHooks).toBe(
    executeNotificationHooks,
  )
  expect(executeNotificationHooks.length).toBe(1)

  const [
    applicationSource,
    bootstrapSource,
    facadeSource,
    notificationSource,
    handlerSource,
    printSource,
  ] = await Promise.all([
    Bun.file(
      new URL(
        '../application/hooks/runNotificationHooks.ts',
        import.meta.url,
      ),
    ).text(),
    Bun.file(new URL('./notificationHooks.ts', import.meta.url)).text(),
    Bun.file(new URL('../utils/hooks.ts', import.meta.url)).text(),
    Bun.file(new URL('./notification.ts', import.meta.url)).text(),
    Bun.file(
      new URL('../services/mcp/elicitationHandler.ts', import.meta.url),
    ).text(),
    Bun.file(new URL('../cli/print.ts', import.meta.url)).text(),
  ])

  expect(applicationSource).not.toContain('/bootstrap/')
  expect(applicationSource).not.toContain('/infrastructure/')
  expect(applicationSource).not.toContain('/utils/')
  expect(applicationSource).not.toContain('@modelcontextprotocol')
  expect(applicationSource).not.toContain('process.')
  expect(applicationSource).not.toContain('Bun.')

  expect(bootstrapSource).toContain(
    '/application/hooks/runNotificationHooks.js',
  )
  expect(bootstrapSource).toContain("from './baseHookInput.js'")
  expect(bootstrapSource).toContain("from './hooksOutsideRepl.js'")
  expect(bootstrapSource).toContain(
    'defaultTimeoutMs: DEFAULT_HOOK_EXECUTION_TIMEOUT_MS',
  )

  expect(facadeSource).toContain("from '../bootstrap/notificationHooks.js'")
  expect(facadeSource).not.toContain(
    'async function executeNotificationHooks(',
  )
  expect(facadeSource).not.toContain('NotificationHookInput')

  expect(notificationSource).toContain('./notificationHooks.js')
  expect(handlerSource).toContain('../../bootstrap/notificationHooks.js')
  expect(handlerSource).not.toContain('../../utils/hooks.js')
  expect(printSource).toContain('src/bootstrap/notificationHooks.js')
  expect(printSource).not.toContain('src/utils/hooks.js')
})
