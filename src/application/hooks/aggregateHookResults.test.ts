import { describe, expect, test } from 'bun:test'
import type { HookResult } from '../ports/agentHook.js'
import type { HookResultMessage } from '../../types/message.js'
import {
  aggregateHookResults,
  type AggregateHookResultsDependencies,
  type AggregatedHookResult,
  type HookOutcomeCounts,
} from './aggregateHookResults.js'

const commandHook = {
  type: 'command',
  command: 'check',
} as HookResult['hook']

async function* resultStream(
  results: HookResult[],
): AsyncGenerator<HookResult> {
  for (const result of results) yield result
}

async function collect(
  generator: AsyncGenerator<AggregatedHookResult, HookOutcomeCounts>,
): Promise<{
  values: AggregatedHookResult[]
  outcomes: HookOutcomeCounts
}> {
  const values: AggregatedHookResult[] = []
  while (true) {
    const next = await generator.next()
    if (next.done) return { values, outcomes: next.value }
    values.push(next.value)
  }
}

function createDependencies() {
  const logs: string[] = []
  const notifications: HookResult[] = []
  const dependencies: AggregateHookResultsDependencies<'PreToolUse'> = {
    describeHook(hook) {
      return hook.type === 'command' ? hook.command : hook.type
    },
    createSystemMessage(input) {
      return {
        type: 'hook_result',
        projection: 'system',
        input,
      } as HookResultMessage
    },
    getHookSource(hook) {
      return hook === commandHook ? 'settings' : undefined
    },
    notifySessionHook(result) {
      notifications.push(result)
    },
    log(message) {
      logs.push(message)
    },
  }
  return { dependencies, logs, notifications }
}

describe('Hook result application aggregation', () => {
  test('projects every result field in the established incremental order', async () => {
    const { dependencies, logs, notifications } = createDependencies()
    const message = { type: 'hook_result', id: 'direct' } as HookResultMessage
    const permissionRequestResult = {
      behavior: 'allow',
    } as NonNullable<HookResult['permissionRequestResult']>
    const elicitationResponse = {
      action: 'accept',
      content: { value: true },
    } as NonNullable<HookResult['elicitationResponse']>
    const elicitationResultResponse = {
      action: 'decline',
    } as NonNullable<HookResult['elicitationResultResponse']>
    const result: HookResult = {
      hook: commandHook,
      outcome: 'blocking',
      preventContinuation: true,
      stopReason: 'stop',
      blockingError: { blockingError: 'blocked', command: 'check' },
      message,
      systemMessage: 'system',
      additionalContext: 'context',
      initialUserMessage: 'initial',
      watchPaths: ['one', 'two'],
      updatedMCPToolOutput: { changed: true },
      permissionBehavior: 'allow',
      hookPermissionDecisionReason: 'approved',
      updatedInput: { path: 'new' },
      permissionRequestResult,
      retry: true,
      elicitationResponse,
      elicitationResultResponse,
    }

    const aggregated = await collect(
      aggregateHookResults(
        {
          results: resultStream([result]),
          hookEvent: 'PreToolUse',
          hookName: 'PreToolUse:Write',
          toolUseID: 'tool-1',
        },
        dependencies,
      ),
    )

    expect(aggregated.values).toEqual([
      { preventContinuation: true, stopReason: 'stop' },
      { blockingError: result.blockingError },
      { message },
      {
        message: {
          type: 'hook_result',
          projection: 'system',
          input: {
            content: 'system',
            hookName: 'PreToolUse:Write',
            toolUseID: 'tool-1',
            hookEvent: 'PreToolUse',
          },
        },
      },
      { additionalContexts: ['context'] },
      { initialUserMessage: 'initial' },
      { watchPaths: ['one', 'two'] },
      { updatedMCPToolOutput: { changed: true } },
      {
        permissionBehavior: 'allow',
        hookPermissionDecisionReason: 'approved',
        hookSource: 'settings',
        updatedInput: { path: 'new' },
      },
      { permissionRequestResult },
      { retry: true },
      { elicitationResponse },
      { elicitationResultResponse },
    ])
    expect(aggregated.outcomes).toEqual({
      success: 0,
      blocking: 1,
      non_blocking_error: 0,
      cancelled: 0,
    })
    expect(notifications).toEqual([result])
    expect(logs).toEqual([
      'Hook PreToolUse (check) requested preventContinuation',
      'Hook PreToolUse (check) provided additionalContext (7 chars)',
      'Hook PreToolUse (check) provided initialUserMessage (7 chars)',
      'Hook PreToolUse (check) provided 2 watchPaths',
      'Hook PreToolUse (check) replaced MCP tool output',
      'Hook PreToolUse (check) returned permissionDecision: allow (reason: approved)',
      'Hook PreToolUse (check) modified tool input keys: [path]',
    ])
  })

  test('preserves deny, ask, and allow precedence across the result stream', async () => {
    const { dependencies } = createDependencies()
    const results: HookResult[] = [
      {
        hook: commandHook,
        outcome: 'success',
        permissionBehavior: 'allow',
        updatedInput: { phase: 'allow' },
      },
      {
        hook: commandHook,
        outcome: 'success',
        permissionBehavior: 'ask',
        updatedInput: { phase: 'ask' },
      },
      {
        hook: commandHook,
        outcome: 'blocking',
        permissionBehavior: 'deny',
      },
      {
        hook: commandHook,
        outcome: 'success',
        permissionBehavior: 'allow',
        updatedInput: { ignored: true },
      },
      { hook: commandHook, outcome: 'cancelled' },
    ]

    const aggregated = await collect(
      aggregateHookResults(
        {
          results: resultStream(results),
          hookEvent: 'PreToolUse',
          hookName: 'PreToolUse:Write',
          toolUseID: 'tool-1',
        },
        dependencies,
      ),
    )

    expect(aggregated.values).toEqual([
      {
        permissionBehavior: 'allow',
        hookPermissionDecisionReason: undefined,
        hookSource: 'settings',
        updatedInput: { phase: 'allow' },
      },
      {
        permissionBehavior: 'ask',
        hookPermissionDecisionReason: undefined,
        hookSource: 'settings',
        updatedInput: { phase: 'ask' },
      },
      {
        permissionBehavior: 'deny',
        hookPermissionDecisionReason: undefined,
        hookSource: 'settings',
        updatedInput: undefined,
      },
      {
        permissionBehavior: 'deny',
        hookPermissionDecisionReason: undefined,
        hookSource: 'settings',
        updatedInput: { ignored: true },
      },
      {
        permissionBehavior: 'deny',
        hookPermissionDecisionReason: undefined,
        hookSource: 'settings',
        updatedInput: undefined,
      },
    ])
    expect(aggregated.outcomes).toEqual({
      success: 3,
      blocking: 1,
      non_blocking_error: 0,
      cancelled: 1,
    })
  })

  test('keeps passthrough input silent and skips callback notifications', async () => {
    const { dependencies, notifications } = createDependencies()
    const callbackHook = {
      type: 'callback',
      async callback() {
        return {}
      },
    } as HookResult['hook']
    const results: HookResult[] = [
      {
        hook: callbackHook,
        outcome: 'success',
        updatedInput: { callback: true },
      },
      {
        hook: commandHook,
        outcome: 'non_blocking_error',
        permissionBehavior: 'passthrough',
        updatedInput: { passthrough: true },
      },
    ]

    const aggregated = await collect(
      aggregateHookResults(
        {
          results: resultStream(results),
          hookEvent: 'PreToolUse',
          hookName: 'PreToolUse:Write',
          toolUseID: 'tool-1',
        },
        dependencies,
      ),
    )

    expect(aggregated.values).toEqual([{ updatedInput: { callback: true } }])
    expect(aggregated.outcomes).toEqual({
      success: 1,
      blocking: 0,
      non_blocking_error: 1,
      cancelled: 0,
    })
    expect(notifications).toEqual([results[1]])
  })

  test('closes the result source when aggregation consumption stops early', async () => {
    const { dependencies } = createDependencies()
    let closed = false
    const results = (async function* (): AsyncGenerator<HookResult> {
      try {
        yield {
          hook: commandHook,
          outcome: 'success',
          message: {
            type: 'hook_result',
            id: 'first',
          } as HookResultMessage,
        }
        yield { hook: commandHook, outcome: 'success' }
      } finally {
        closed = true
      }
    })()
    const generator = aggregateHookResults(
      {
        results,
        hookEvent: 'PreToolUse',
        hookName: 'PreToolUse:Write',
        toolUseID: 'tool-1',
      },
      dependencies,
    )

    expect((await generator.next()).done).toBe(false)
    await generator.return({
      success: 0,
      blocking: 0,
      non_blocking_error: 0,
      cancelled: 0,
    })
    expect(closed).toBe(true)
  })
})
