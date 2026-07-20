import { expect, test } from 'bun:test'
import { spawnHookProcess } from '../infrastructure/hooks/spawnHookProcess.js'
import { composeHookProcessIO } from './hookProcessIO.js'
import {
  composeHookShellCommand,
  runHookProcessLifecycle,
} from './hookProcessLifecycle.js'

test('composed hook process lifecycle runs a real foreground process', async () => {
  const child = spawnHookProcess(
    process.execPath,
    [
      '-e',
      'process.stdin.setEncoding("utf8");' +
        'let input="";' +
        'process.stdin.on("data",chunk=>input+=chunk);' +
        'process.stdin.on("end",()=>{' +
        'process.stdout.write("out:"+input.trim());' +
        'process.stderr.write("err");' +
        '});',
    ],
    {
      env: process.env,
      cwd: process.cwd(),
      windowsHide: true,
    },
  )
  const signal = new AbortController().signal
  const shellCommand = composeHookShellCommand(child, signal, 5_000)
  const session = composeHookProcessIO(child).startStreaming({
    inputWritten: false,
    jsonInput: '{"event":"Stop"}',
    background: () => false,
    isAborted: () => signal.aborted,
  })

  await expect(
    runHookProcessLifecycle({
      session,
      cleanup: () => shellCommand.cleanup(),
      hookId: 'hook-real',
      hookName: 'command',
      hookEvent: 'Stop',
      diagnosticStartTimeMs: Date.now(),
    }),
  ).resolves.toEqual({
    stdout: 'out:{"event":"Stop"}',
    stderr: 'err',
    output: 'out:{"event":"Stop"}err',
    status: 0,
    aborted: false,
  })
})

test('hook process lifecycle composition preserves layer boundaries', async () => {
  expect(composeHookShellCommand.length).toBe(3)
  expect(runHookProcessLifecycle.length).toBe(1)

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
          '../application/hooks/runHookProcessLifecycle.ts',
          import.meta.url,
        ),
      ).text(),
      Bun.file(
        new URL('../infrastructure/hooks/hookShellCommand.ts', import.meta.url),
      ).text(),
      Bun.file(new URL('./hookProcessLifecycle.ts', import.meta.url)).text(),
      Bun.file(new URL('./executeCommandHook.ts', import.meta.url)).text(),
      Bun.file(new URL('./hookHelperCommands.ts', import.meta.url)).text(),
      Bun.file(new URL('../utils/hooks.ts', import.meta.url)).text(),
    ])

  expect(applicationSource).not.toContain('/bootstrap/')
  expect(applicationSource).not.toContain('/infrastructure/')
  expect(applicationSource).not.toContain('child_process')
  expect(applicationSource).not.toContain('process.env')
  expect(applicationSource).not.toContain('Bun.')
  expect(infrastructureSource).toContain('/utils/ShellCommand.js')
  expect(infrastructureSource).toContain('/utils/task/TaskOutput.js')
  expect(infrastructureSource).not.toContain('/bootstrap/')
  expect(bootstrapSource).toContain(
    '/application/hooks/runHookProcessLifecycle.js',
  )
  expect(bootstrapSource).toContain('/infrastructure/hooks/hookShellCommand.js')
  expect(compositionSource).toContain(
    "from './hookProcessLifecycle.js'",
  )
  expect(helperCommandsSource).toContain("from './executeCommandHook.js'")
  expect(hooksSource).toContain("from '../bootstrap/hookHelperCommands.js'")
  expect(hooksSource).not.toContain(
    "from '../bootstrap/executeCommandHook.js'",
  )
  expect(hooksSource).not.toContain(
    "from '../bootstrap/hookProcessLifecycle.js'",
  )
  expect(hooksSource).not.toContain('wrapSpawn')
  expect(hooksSource).not.toContain('new TaskOutput')
  expect(hooksSource).not.toContain('startHookProgressInterval')
  expect(hooksSource).not.toContain('logForDiagnosticsNoPII')
  expect(hooksSource).not.toContain('getErrnoCode')
  expect(compositionSource.match(/runHookProcessLifecycle/g)).toHaveLength(2)
})
