import { expect, test } from 'bun:test'
import { spawnHookProcess } from '../infrastructure/hooks/spawnHookProcess.js'
import { composeHookProcessIO } from './hookProcessIO.js'

test('composed hook process I/O recognizes a real async response', async () => {
  const child = spawnHookProcess(
    process.execPath,
    [
      '-e',
      'process.stdin.resume();' +
        'process.stdin.on("end",()=>process.stdout.write(' +
        `'${JSON.stringify({ async: true, asyncTimeout: 75 })}\\noutput'))`,
    ],
    {
      env: process.env,
      cwd: process.cwd(),
      windowsHide: true,
    },
  )
  const processIO = composeHookProcessIO(child)
  const responses: unknown[] = []
  const session = processIO.startStreaming({
    inputWritten: false,
    jsonInput: '{"hook_event_name":"Stop"}',
    background(response) {
      responses.push(response)
      return true
    },
    isAborted: () => false,
  })

  await session.writeInitialInput()
  await expect(session.asyncResult).resolves.toMatchObject({ status: 0 })
  await expect(session.closeResult).resolves.toMatchObject({ status: 0 })
  expect(responses).toEqual([{ async: true, asyncTimeout: 75 }])
  expect(session.isOwnershipTransferred()).toBe(true)
})

test('hook process I/O composition preserves layer boundaries', async () => {
  expect(composeHookProcessIO.length).toBe(1)

  const [
    applicationSource,
    infrastructureSource,
    bootstrapSource,
    compositionSource,
    helperCommandsSource,
    hooksSource,
  ] = await Promise.all([
      Bun.file(
        new URL('../application/hooks/hookProcessIO.ts', import.meta.url),
      ).text(),
      Bun.file(
        new URL('../infrastructure/hooks/hookProcessIO.ts', import.meta.url),
      ).text(),
      Bun.file(new URL('./hookProcessIO.ts', import.meta.url)).text(),
      Bun.file(new URL('./executeCommandHook.ts', import.meta.url)).text(),
      Bun.file(new URL('./hookHelperCommands.ts', import.meta.url)).text(),
      Bun.file(new URL('../utils/hooks.ts', import.meta.url)).text(),
    ])

  expect(applicationSource).not.toContain('/bootstrap/')
  expect(applicationSource).not.toContain('/infrastructure/')
  expect(applicationSource).not.toContain('child_process')
  expect(applicationSource).not.toContain('process.env')
  expect(applicationSource).not.toContain('process.cwd')
  expect(applicationSource).not.toContain('Bun.')
  expect(infrastructureSource).toContain("from 'child_process'")
  expect(infrastructureSource).toContain('/application/hooks/hookProcessIO.js')
  expect(infrastructureSource).not.toContain('/bootstrap/')
  expect(bootstrapSource).toContain('/application/hooks/hookProcessIO.js')
  expect(bootstrapSource).toContain('/infrastructure/hooks/hookProcessIO.js')
  expect(compositionSource).toContain("from './hookProcessIO.js'")
  expect(helperCommandsSource).toContain("from './executeCommandHook.js'")
  expect(hooksSource).toContain("from '../bootstrap/hookHelperCommands.js'")
  expect(hooksSource).not.toContain(
    "from '../bootstrap/executeCommandHook.js'",
  )
  expect(hooksSource).not.toContain(
    "from '../bootstrap/hookProcessIO.js'",
  )
  expect(hooksSource).not.toContain('child.stdout')
  expect(hooksSource).not.toContain('child.stderr')
  expect(hooksSource).not.toContain('child.stdin')
  expect(compositionSource.match(/composeHookProcessIO/g)).toHaveLength(2)
})
