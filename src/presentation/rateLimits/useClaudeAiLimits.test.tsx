import { expect, test } from 'bun:test'
import React from 'react'
import { PassThrough } from 'stream'
import {
  getCurrentClaudeAiLimits,
  publishClaudeAiLimits,
} from '../../application/rateLimits/state.js'
import { renderSync } from '../../ink/root.js'
import { useClaudeAiLimits } from './useClaudeAiLimits.js'

test('Claude AI limits presentation hook subscribes to application state', async () => {
  const original = getCurrentClaudeAiLimits()
  const statuses: string[] = []
  const stdout = new PassThrough() as PassThrough & {
    columns: number
    rows: number
  }
  stdout.columns = 80
  stdout.rows = 24

  function Reader(): null {
    statuses.push(useClaudeAiLimits().status)
    return null
  }

  const instance = renderSync(React.createElement(Reader), {
    stdout: stdout as unknown as NodeJS.WriteStream,
    stdin: process.stdin,
    stderr: process.stderr,
    exitOnCtrlC: false,
    patchConsole: false,
  })

  try {
    expect(statuses.at(-1)).toBe(original.status)
    publishClaudeAiLimits({
      status: 'rejected',
      unifiedRateLimitFallbackAvailable: false,
    })
    await new Promise(resolve => setImmediate(resolve))
    expect(statuses.at(-1)).toBe('rejected')
  } finally {
    instance.unmount()
    instance.cleanup()
    publishClaudeAiLimits(original)
  }
})
