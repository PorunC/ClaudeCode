import { expect, test } from 'bun:test'
import * as React from 'react'
import { PassThrough } from 'stream'
import type { AggregatedHookResult } from '../application/hooks/aggregateHookResults.js'
import type { PermissionRequestHookRuntime } from '../application/ports/permissionRequestHooks.js'
import type { ToolUseContext } from '../Tool.js'
import type { PermissionUpdate } from '../types/permissions.js'
import { renderSync } from '../ink/root.js'
import {
  PermissionRequestHookRuntimeProvider,
  usePermissionRequestHookRuntime,
} from './permissionRequestHookRuntime.js'

function createOutput(): PassThrough & { columns: number; rows: number } {
  const stdout = new PassThrough() as PassThrough & {
    columns: number
    rows: number
  }
  stdout.columns = 80
  stdout.rows = 24
  return stdout
}

test('PermissionRequest Hook runtime provider exposes its runtime unchanged', () => {
  const runtime: PermissionRequestHookRuntime<
    ToolUseContext,
    PermissionUpdate,
    AggregatedHookResult
  > = {
    async *executePermissionRequestHooks() {},
  }
  let observed: typeof runtime | undefined

  function Reader(): null {
    observed = usePermissionRequestHookRuntime()
    return null
  }

  const stdout = createOutput()
  const instance = renderSync(
    <PermissionRequestHookRuntimeProvider runtime={runtime}>
      <Reader />
    </PermissionRequestHookRuntimeProvider>,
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
