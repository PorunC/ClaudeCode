import { expect, test } from 'bun:test'
import { executeCommandHook } from './executeCommandHook.js'

test('command Hook execution is composed outside its compatibility caller', async () => {
  expect(executeCommandHook.length).toBe(12)

  const [
    applicationSource,
    bootstrapSource,
    outsideReplSource,
    replExecutionSource,
    helperCommandsSource,
    hooksSource,
  ] = await Promise.all([
    Bun.file(
      new URL(
        '../application/hooks/executeCommandHook.ts',
        import.meta.url,
      ),
    ).text(),
    Bun.file(new URL('./executeCommandHook.ts', import.meta.url)).text(),
    Bun.file(new URL('./hooksOutsideRepl.ts', import.meta.url)).text(),
    Bun.file(new URL('./replHookExecution.ts', import.meta.url)).text(),
    Bun.file(new URL('./hookHelperCommands.ts', import.meta.url)).text(),
    Bun.file(new URL('../utils/hooks.ts', import.meta.url)).text(),
  ])

  expect(applicationSource).toContain("from './hookProcessIO.js'")
  expect(applicationSource).toContain("from './launchHookProcess.js'")
  expect(applicationSource).toContain(
    "from './prepareHookCommandExecution.js'",
  )
  expect(applicationSource).toContain(
    "from './runHookProcessLifecycle.js'",
  )
  expect(applicationSource).toContain(
    "from './transferHookProcessToBackground.js'",
  )
  expect(applicationSource).not.toContain('/bootstrap/')
  expect(applicationSource).not.toContain('/infrastructure/')
  expect(applicationSource).not.toContain('/utils/')
  expect(applicationSource).not.toContain('child_process')
  expect(applicationSource).not.toContain('process.env')
  expect(applicationSource).not.toContain('Bun.')

  expect(bootstrapSource).toContain(
    '/application/hooks/executeCommandHook.js',
  )
  expect(bootstrapSource).toContain("from './hookCommandPreparation.js'")
  expect(bootstrapSource).toContain("from './hookProcess.js'")
  expect(bootstrapSource).toContain("from './hookProcessIO.js'")
  expect(bootstrapSource).toContain("from './hookProcessLifecycle.js'")
  expect(bootstrapSource).toContain("from './hookBackgroundTransfer.js'")
  expect(bootstrapSource).toContain('log: logForDebugging')
  expect(bootstrapSource).toContain('now: Date.now')
  expect(outsideReplSource).toContain("from './executeCommandHook.js'")
  expect(outsideReplSource.match(/executeCommandHook\(/g)).toHaveLength(1)
  expect(replExecutionSource).toContain("from './executeCommandHook.js'")
  expect(replExecutionSource.match(/executeCommandHook\(/g)).toHaveLength(1)
  expect(helperCommandsSource).toContain("from './executeCommandHook.js'")
  expect(helperCommandsSource.match(/executeCommandHook\(/g)).toHaveLength(1)

  expect(hooksSource).not.toContain(
    "from '../bootstrap/executeCommandHook.js'",
  )
  expect(hooksSource).not.toContain("from '../bootstrap/hookProcess.js'")
  expect(hooksSource).not.toContain(
    "from '../bootstrap/hookProcessIO.js'",
  )
  expect(hooksSource).not.toContain(
    "from '../bootstrap/hookProcessLifecycle.js'",
  )
  expect(hooksSource).not.toContain(
    "from '../bootstrap/hookBackgroundTransfer.js'",
  )
  expect(hooksSource).not.toContain(
    "from '../bootstrap/hookCommandPreparation.js'",
  )
  expect(hooksSource).not.toContain('async_hook_')
  expect(hooksSource).not.toContain('execCommandHook')
})
