import { expect, test } from 'bun:test'
import type { ShellCommand } from '../utils/ShellCommand.js'
import {
  clearAllAsyncHooks,
  getPendingAsyncHooks,
} from '../utils/hooks/AsyncHookRegistry.js'
import { TaskOutput } from '../utils/task/TaskOutput.js'
import { transferHookProcessToBackground } from './hookBackgroundTransfer.js'

test('composed background transfer preserves registry fields', () => {
  clearAllAsyncHooks()
  const taskOutput = new TaskOutput('hook_background_composition', null)
  const backgroundCalls: string[] = []
  const process: ShellCommand = {
    background(processId) {
      backgroundCalls.push(processId)
      return true
    },
    result: Promise.resolve({
      code: 0,
      stdout: '',
      stderr: '',
      interrupted: false,
    }),
    kill() {},
    status: 'running',
    cleanup() {},
    taskOutput,
  }

  try {
    expect(
      transferHookProcessToBackground({
        processId: 'async_hook_42',
        hookId: 'hook-42',
        process,
        asyncResponse: { async: true, asyncTimeout: 2500 },
        hookEvent: 'Stop',
        hookName: 'stop-command',
        command: 'echo stop',
        pluginId: 'plugin@example',
      }),
    ).toBe(true)
    expect(backgroundCalls).toEqual(['async_hook_42'])
    expect(getPendingAsyncHooks()).toEqual([
      expect.objectContaining({
        processId: 'async_hook_42',
        hookId: 'hook-42',
        shellCommand: process,
        hookEvent: 'Stop',
        hookName: 'stop-command',
        command: 'echo stop',
        pluginId: 'plugin@example',
        timeout: 2500,
      }),
    ])
  } finally {
    clearAllAsyncHooks()
    taskOutput.clear()
  }
})

test('hook background transfer composition preserves layer boundaries', async () => {
  expect(transferHookProcessToBackground.length).toBe(1)

  const [
    applicationSource,
    infrastructureSource,
    bootstrapSource,
    compositionSource,
    helperCommandsSource,
    hooksSource,
  ] = await Promise.all([
      Bun.file(
        new URL(
          '../application/hooks/transferHookProcessToBackground.ts',
          import.meta.url,
        ),
      ).text(),
      Bun.file(
        new URL('../infrastructure/hooks/hookShellCommand.ts', import.meta.url),
      ).text(),
      Bun.file(new URL('./hookBackgroundTransfer.ts', import.meta.url)).text(),
      Bun.file(new URL('./executeCommandHook.ts', import.meta.url)).text(),
      Bun.file(new URL('./hookHelperCommands.ts', import.meta.url)).text(),
      Bun.file(new URL('../utils/hooks.ts', import.meta.url)).text(),
    ])

  expect(applicationSource).not.toContain('/bootstrap/')
  expect(applicationSource).not.toContain('/infrastructure/')
  expect(applicationSource).not.toContain('child_process')
  expect(applicationSource).not.toContain('process.env')
  expect(applicationSource).not.toContain('Bun.')
  expect(infrastructureSource).toContain('setImmediate')
  expect(infrastructureSource).not.toContain('/bootstrap/')
  expect(bootstrapSource).toContain(
    '/application/hooks/transferHookProcessToBackground.js',
  )
  expect(bootstrapSource).toContain("from './asyncHookRegistry.js'")
  expect(bootstrapSource).not.toContain('/utils/hooks/AsyncHookRegistry.js')
  expect(bootstrapSource).toContain('/utils/messageQueueManager.js')
  expect(compositionSource).toContain(
    "from './hookBackgroundTransfer.js'",
  )
  expect(helperCommandsSource).toContain("from './executeCommandHook.js'")
  expect(hooksSource).toContain("from '../bootstrap/hookHelperCommands.js'")
  expect(hooksSource).not.toContain(
    "from '../bootstrap/executeCommandHook.js'",
  )
  expect(hooksSource).not.toContain(
    "from '../bootstrap/hookBackgroundTransfer.js'",
  )
  expect(hooksSource).not.toContain('function executeInBackground')
  expect(hooksSource).not.toContain('registerPendingAsyncHook')
  expect(hooksSource).not.toContain('enqueuePendingNotification')
  expect(hooksSource).not.toContain('wrapInSystemReminder')
  expect(
    compositionSource.match(/transferHookProcessToBackground/g),
  ).toHaveLength(2)
})
