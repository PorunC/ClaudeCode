import { expect, test } from 'bun:test'
import { spawnHookProcess } from '../infrastructure/hooks/spawnHookProcess.js'
import * as legacyRegistry from '../utils/hooks/AsyncHookRegistry.js'
import {
  checkForAsyncHookResponses,
  clearAllAsyncHooks,
  finalizePendingAsyncHooks,
  getPendingAsyncHooks,
  registerPendingAsyncHook,
  removeDeliveredAsyncHooks,
} from './asyncHookRegistry.js'
import { composeHookShellCommand } from './hookProcessLifecycle.js'

test('composed async hook registry processes a real completed command', async () => {
  clearAllAsyncHooks()
  const child = spawnHookProcess(
    process.execPath,
    ['-e', 'process.stdout.write(\'{"continue":false}\\n\')'],
    {
      env: process.env,
      cwd: process.cwd(),
      windowsHide: true,
    },
  )
  const command = composeHookShellCommand(
    child,
    new AbortController().signal,
    5_000,
  )

  try {
    registerPendingAsyncHook({
      processId: 'async_real',
      hookId: 'hook-real',
      asyncResponse: { async: true, asyncTimeout: 2500 },
      hookName: 'real-command',
      hookEvent: 'Stop',
      command: 'emit response',
      shellCommand: command,
      pluginId: 'plugin@example',
    })
    await command.result

    await expect(checkForAsyncHookResponses()).resolves.toEqual([
      {
        processId: 'async_real',
        response: { continue: false },
        hookName: 'real-command',
        hookEvent: 'Stop',
        toolName: undefined,
        pluginId: 'plugin@example',
        stdout: '{"continue":false}\n',
        stderr: '',
        exitCode: 0,
      },
    ])
    expect(getPendingAsyncHooks()).toEqual([])
  } finally {
    clearAllAsyncHooks()
  }
})

test('legacy async registry facade preserves composed export identities', async () => {
  expect(legacyRegistry.registerPendingAsyncHook).toBe(registerPendingAsyncHook)
  expect(legacyRegistry.getPendingAsyncHooks).toBe(getPendingAsyncHooks)
  expect(legacyRegistry.checkForAsyncHookResponses).toBe(
    checkForAsyncHookResponses,
  )
  expect(legacyRegistry.removeDeliveredAsyncHooks).toBe(
    removeDeliveredAsyncHooks,
  )
  expect(legacyRegistry.finalizePendingAsyncHooks).toBe(
    finalizePendingAsyncHooks,
  )
  expect(legacyRegistry.clearAllAsyncHooks).toBe(clearAllAsyncHooks)

  const [applicationSource, bootstrapSource, facadeSource, transferSource] =
    await Promise.all([
      Bun.file(
        new URL('../application/hooks/asyncHookRegistry.ts', import.meta.url),
      ).text(),
      Bun.file(new URL('./asyncHookRegistry.ts', import.meta.url)).text(),
      Bun.file(
        new URL('../utils/hooks/AsyncHookRegistry.ts', import.meta.url),
      ).text(),
      Bun.file(new URL('./hookBackgroundTransfer.ts', import.meta.url)).text(),
    ])

  expect(applicationSource).not.toContain('/bootstrap/')
  expect(applicationSource).not.toContain('/infrastructure/')
  expect(applicationSource).not.toContain('child_process')
  expect(applicationSource).not.toContain('process.env')
  expect(applicationSource).not.toContain('Bun.')
  expect(bootstrapSource).toContain('/application/hooks/asyncHookRegistry.js')
  expect(bootstrapSource).toContain('/infrastructure/hooks/hookShellCommand.js')
  expect(facadeSource).toContain('/bootstrap/asyncHookRegistry.js')
  expect(facadeSource).not.toContain('new Map')
  expect(transferSource).toContain("from './asyncHookRegistry.js'")
  expect(transferSource).not.toContain('/utils/hooks/AsyncHookRegistry.js')
})
