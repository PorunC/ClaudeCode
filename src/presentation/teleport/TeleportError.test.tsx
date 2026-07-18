import { expect, test } from 'bun:test'
import React from 'react'
import { PassThrough } from 'stream'
import { renderSync } from '../../ink/root.js'
import { TeleportError } from './TeleportError.js'

test('teleport prerequisite presentation completes when errors are ignored', async () => {
    const stdout = new PassThrough() as PassThrough & {
      columns: number
      rows: number
    }
    stdout.columns = 80
    stdout.rows = 24
    let completed = 0
    let cancelled = 0

    const instance = renderSync(
      <TeleportError
        detectErrors={async () => new Set(['needsGitStash'])}
        errorsToIgnore={new Set(['needsGitStash'])}
        onCancel={() => {
          cancelled += 1
        }}
        onComplete={() => {
          completed += 1
        }}
      />,
      {
        stdout: stdout as unknown as NodeJS.WriteStream,
        stdin: process.stdin,
        stderr: process.stderr,
        exitOnCtrlC: false,
        patchConsole: false,
      },
    )

    try {
      await new Promise(resolve => setImmediate(resolve))
      expect(completed).toBe(1)
      expect(cancelled).toBe(0)
    } finally {
      instance.unmount()
      instance.cleanup()
    }
})
