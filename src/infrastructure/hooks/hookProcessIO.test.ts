import { expect, test } from 'bun:test'
import { adaptHookProcessIO } from './hookProcessIO.js'
import { spawnHookProcess } from './spawnHookProcess.js'

test('hook process I/O adapter forwards streams and lifecycle events', async () => {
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
  const io = adaptHookProcessIO(child)
  io.setOutputEncoding('utf8')

  let stdout = ''
  let stderr = ''
  io.onStdoutData(data => {
    stdout += data
  })
  io.onStderrData(data => {
    stderr += data
  })
  const stdoutEnd = new Promise<void>(resolve => io.onStdoutEnd(resolve))
  const stderrEnd = new Promise<void>(resolve => io.onStderrEnd(resolve))
  const closed = new Promise<number | null>((resolve, reject) => {
    io.onError(reject)
    io.onClose(resolve)
  })

  io.writeStdin('input\n', 'utf8')
  io.endStdin()

  await expect(closed).resolves.toBe(0)
  await Promise.all([stdoutEnd, stderrEnd])
  expect({ stdout, stderr }).toEqual({ stdout: 'out:input', stderr: 'err' })
})
