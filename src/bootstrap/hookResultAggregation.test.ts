import { expect, test } from 'bun:test'
import type { HookResult } from '../application/ports/agentHook.js'
import type { AppState } from '../state/AppStateStore.js'
import {
  aggregateMatchedHookResults,
} from './hookResultAggregation.js'
import { getSessionId } from './state.js'

async function drain(
  generator: AsyncGenerator<unknown, unknown>,
): Promise<unknown> {
  while (true) {
    const next = await generator.next()
    if (next.done) return next.value
  }
}

test('Hook result aggregation is composed outside its compatibility caller', async () => {
  const hook = { type: 'command', command: 'check' } as HookResult['hook']
  const results = (async function* () {
    yield {
      hook,
      outcome: 'success',
      systemMessage: 'system output',
      permissionBehavior: 'allow',
    } satisfies HookResult
  })()
  const generator = aggregateMatchedHookResults({
    resultStreams: [results],
    appState: undefined,
    matchingHooks: [{ hook, hookSource: 'settings' }],
    hookEvent: 'PreToolUse',
    hookName: 'PreToolUse:Write',
    toolUseID: 'tool-1',
    matchQuery: 'Write',
  })

  const first = await generator.next()
  expect(first.done).toBe(false)
  expect(first.value).toEqual({
    message: expect.objectContaining({
      type: 'attachment',
      attachment: {
        type: 'hook_system_message',
        content: 'system output',
        hookName: 'PreToolUse:Write',
        toolUseID: 'tool-1',
        hookEvent: 'PreToolUse',
      },
    }),
  })
  const second = await generator.next()
  expect(second).toEqual({
    done: false,
    value: {
      permissionBehavior: 'allow',
      hookPermissionDecisionReason: undefined,
      hookSource: 'settings',
      updatedInput: undefined,
    },
  })
  const complete = await generator.next()
  expect(complete).toEqual({
    done: true,
    value: {
      success: 1,
      blocking: 0,
      non_blocking_error: 0,
      cancelled: 0,
    },
  })

  const [
    applicationSource,
    bootstrapSource,
    batchSource,
    facadeSource,
    sessionSource,
    stopBootstrapSource,
  ] = await Promise.all([
      Bun.file(
        new URL(
          '../application/hooks/aggregateHookResults.ts',
          import.meta.url,
        ),
      ).text(),
      Bun.file(new URL('./hookResultAggregation.ts', import.meta.url)).text(),
      Bun.file(new URL('./hooksInRepl.ts', import.meta.url)).text(),
      Bun.file(new URL('../utils/hooks.ts', import.meta.url)).text(),
      Bun.file(
        new URL('../utils/hooks/sessionHooks.ts', import.meta.url),
      ).text(),
      Bun.file(new URL('./stopHooks.ts', import.meta.url)).text(),
    ])

  expect(applicationSource).not.toContain('/bootstrap/')
  expect(applicationSource).not.toContain('/infrastructure/')
  expect(applicationSource).not.toContain('/utils/')
  expect(applicationSource).not.toContain('process.env')
  expect(applicationSource).not.toContain('Bun.')
  expect(bootstrapSource).toContain(
    '/application/hooks/aggregateHookResults.js',
  )
  expect(bootstrapSource).toContain('/infrastructure/messages/')
  expect(bootstrapSource).toContain('/utils/hooks/sessionHooks.js')
  expect(batchSource).toContain("from './hookResultAggregation.js'")
  expect(stopBootstrapSource).toContain("from './hooksInRepl.js'")
  expect(facadeSource).not.toContain(
    "from '../bootstrap/hookResultAggregation.js'",
  )
  expect(facadeSource).not.toContain('switch (result.permissionBehavior)')
  expect(facadeSource).not.toContain('requested preventContinuation')
  expect(sessionSource).toContain(
    '/application/hooks/aggregateHookResults.js',
  )
  expect(sessionSource).not.toContain("from '../hooks.js'")
})

test('composed aggregation preserves session Hook success callbacks', async () => {
  const hook = { type: 'command', command: 'check' } as HookResult['hook']
  const callbackCalls: unknown[] = []
  const appState = {
    sessionHooks: new Map([
      [
        getSessionId(),
        {
          hooks: {
            PreToolUse: [
              {
                matcher: 'Write',
                hooks: [
                  {
                    hook,
                    onHookSuccess(callbackHook: unknown, result: unknown) {
                      callbackCalls.push({ callbackHook, result })
                    },
                  },
                ],
              },
            ],
          },
        },
      ],
    ]),
  } as unknown as AppState
  const result = { hook, outcome: 'success' } satisfies HookResult
  const generator = aggregateMatchedHookResults({
    resultStreams: [
      (async function* () {
        yield result
      })(),
    ],
    appState,
    matchingHooks: [{ hook, hookSource: 'settings' }],
    hookEvent: 'PreToolUse',
    hookName: 'PreToolUse:Write',
    toolUseID: 'tool-1',
    matchQuery: 'Write',
  })

  await expect(drain(generator)).resolves.toEqual({
    success: 1,
    blocking: 0,
    non_blocking_error: 0,
    cancelled: 0,
  })
  expect(callbackCalls).toEqual([{ callbackHook: hook, result }])
})
