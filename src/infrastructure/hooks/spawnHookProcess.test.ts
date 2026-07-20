import { expect, test } from 'bun:test'
import { spawnHookProcess } from './spawnHookProcess.js'

test('hook process infrastructure launches a piped child', async () => {
  const child = spawnHookProcess(
    process.execPath,
    ['-e', 'process.stdout.write("spawn-ok")'],
    {
      env: process.env,
      cwd: process.cwd(),
      windowsHide: true,
    },
  )
  child.stdout.setEncoding('utf8')
  let stdout = ''
  child.stdout.on('data', chunk => {
    stdout += chunk
  })

  const exitCode = await new Promise<number | null>((resolve, reject) => {
    child.on('error', reject)
    child.on('close', resolve)
  })

  expect(exitCode).toBe(0)
  expect(stdout).toBe('spawn-ok')
})
