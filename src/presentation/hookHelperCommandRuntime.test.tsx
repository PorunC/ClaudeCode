import { expect, test } from 'bun:test'
import * as React from 'react'
import { PassThrough } from 'stream'
import type { HookHelperCommandRuntime } from '../application/ports/hookHelperCommands.js'
import { renderSync } from '../ink/root.js'
import {
  HookHelperCommandRuntimeProvider,
  useHookHelperCommandRuntime,
} from './hookHelperCommandRuntime.js'

function createOutput(): PassThrough & { columns: number; rows: number } {
  const stdout = new PassThrough() as PassThrough & {
    columns: number
    rows: number
  }
  stdout.columns = 80
  stdout.rows = 24
  return stdout
}

test('helper command runtime provider exposes the composed runtime unchanged', () => {
  const runtime: HookHelperCommandRuntime = {
    createBaseHookInput: () => ({
      session_id: 'session',
      transcript_path: '/tmp/session.jsonl',
      cwd: '/workspace',
    }),
    executeStatusLineCommand: async () => 'ready',
    executeFileSuggestionCommand: async () => ['src/index.ts'],
  }
  let observed: HookHelperCommandRuntime | undefined

  function Reader(): null {
    observed = useHookHelperCommandRuntime()
    return null
  }

  const stdout = createOutput()
  const instance = renderSync(
    <HookHelperCommandRuntimeProvider runtime={runtime}>
      <Reader />
    </HookHelperCommandRuntimeProvider>,
    {
      stdout: stdout as unknown as NodeJS.WriteStream,
      stdin: process.stdin,
      stderr: process.stderr,
      exitOnCtrlC: false,
      patchConsole: false,
    },
  )

  try {
    expect(observed).toBe(runtime)
  } finally {
    instance.unmount()
    instance.cleanup()
  }
})
