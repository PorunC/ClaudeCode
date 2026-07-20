import { expect, test } from 'bun:test'
import { spawnHookProcess } from './spawnHookProcess.js'
import {
  createHookShellCommand,
  readHookShellCommandOutput,
  readSettledHookShellCommandOutput,
} from './hookShellCommand.js'

test('hook shell command owns timeout and captured process output', async () => {
  const child = spawnHookProcess(
    process.execPath,
    [
      '-e',
      'process.stdout.write("stdout");process.stderr.write("stderr")',
    ],
    {
      env: process.env,
      cwd: process.cwd(),
      windowsHide: true,
    },
  )
  const command = createHookShellCommand(
    child,
    new AbortController().signal,
    5_000,
  )

  await expect(command.result).resolves.toMatchObject({
    code: 0,
    stdout: 'stdout',
    stderr: 'stderr',
    interrupted: false,
  })
  await expect(readHookShellCommandOutput(command)).resolves.toEqual({
    stdout: 'stdout',
    stderr: 'stderr',
  })
  await expect(readSettledHookShellCommandOutput(command)).resolves.toEqual({
    stdout: 'stdout',
    stderr: 'stderr',
  })
  expect(command.status).toBe('completed')
  command.cleanup()
})

test('hook shell command preserves abort cancellation behavior', async () => {
  const child = spawnHookProcess(
    process.execPath,
    ['-e', 'setInterval(() => {}, 1000)'],
    {
      env: process.env,
      cwd: process.cwd(),
      windowsHide: true,
    },
  )
  const controller = new AbortController()
  const command = createHookShellCommand(child, controller.signal, 5_000)
  const closed = new Promise<void>((resolve, reject) => {
    child.on('error', reject)
    child.on('close', () => resolve())
  })

  controller.abort()
  await expect(command.result).resolves.toMatchObject({
    code: 137,
    interrupted: true,
  })
  expect(command.status).toBe('killed')
  await closed
  command.cleanup()
})
