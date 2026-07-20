import { describe, expect, test } from 'bun:test'
import {
  createEnvironmentHookUseCases,
  type EnvironmentHookDependencies,
} from './runEnvironmentHooks.js'

type BaseInput = { session_id: string }
type TestResult = {
  id: string
  watchPaths?: string[]
  systemMessage?: string
}
type Execution = Parameters<
  EnvironmentHookDependencies<BaseInput, TestResult>['executeHooks']
>[0]

function createHarness(
  results: TestResult[] = [],
  overrides: Partial<
    EnvironmentHookDependencies<BaseInput, TestResult>
  > = {},
) {
  const events: string[] = []
  const executions: Execution[] = []
  const dependencies: EnvironmentHookDependencies<BaseInput, TestResult> = {
    createBaseHookInput() {
      events.push('base-input')
      return { session_id: 'session-1' }
    },
    async executeHooks(input) {
      events.push('execute')
      executions.push(input)
      return results
    },
    invalidateSessionEnvCache() {
      events.push('invalidate')
    },
    defaultTimeoutMs: 600_000,
    ...overrides,
  }
  return {
    ...createEnvironmentHookUseCases(dependencies),
    events,
    executions,
  }
}

describe('environment Hook application use cases', () => {
  test('executes CwdChanged, invalidates, and projects non-empty results', async () => {
    const first: TestResult = {
      id: 'one',
      watchPaths: ['/one', '/shared'],
      systemMessage: 'first',
    }
    const second: TestResult = {
      id: 'two',
      watchPaths: ['/shared'],
      systemMessage: '',
    }
    const harness = createHarness([first, second])

    const output = await harness.executeCwdChangedHooks('/old', '/new')
    expect(harness.events).toEqual(['base-input', 'execute', 'invalidate'])
    expect(harness.executions).toEqual([
      {
        hookInput: {
          session_id: 'session-1',
          hook_event_name: 'CwdChanged',
          old_cwd: '/old',
          new_cwd: '/new',
        },
        timeoutMs: 600_000,
      },
    ])
    expect(output).toEqual({
      results: [first, second],
      watchPaths: ['/one', '/shared', '/shared'],
      systemMessages: ['first'],
    })
    expect(output.results[0]).toBe(first)
    expect(output.results[1]).toBe(second)
  })

  test('executes FileChanged with zero timeout and skips empty invalidation', async () => {
    const harness = createHarness()
    expect(
      await harness.executeFileChangedHooks('/project/.env', 'unlink', 0),
    ).toEqual({ results: [], watchPaths: [], systemMessages: [] })
    expect(harness.events).toEqual(['base-input', 'execute'])
    expect(harness.executions).toEqual([
      {
        hookInput: {
          session_id: 'session-1',
          hook_event_name: 'FileChanged',
          file_path: '/project/.env',
          event: 'unlink',
        },
        timeoutMs: 0,
      },
    ])
  })

  test('does not invalidate after execution failure', async () => {
    const events: string[] = []
    const harness = createHarness([], {
      createBaseHookInput() {
        events.push('base-input')
        return { session_id: 'session-1' }
      },
      async executeHooks() {
        events.push('execute')
        throw new Error('environment Hook failed')
      },
      invalidateSessionEnvCache() {
        events.push('invalidate')
      },
    })

    await expect(
      harness.executeCwdChangedHooks('/old', '/new'),
    ).rejects.toThrow('environment Hook failed')
    expect(events).toEqual(['base-input', 'execute'])
  })

  test('propagates cache invalidation failures for non-empty results', async () => {
    const harness = createHarness([{ id: 'one' }], {
      invalidateSessionEnvCache() {
        throw new Error('cache unavailable')
      },
    })
    await expect(
      harness.executeFileChangedHooks('/project/.env', 'change'),
    ).rejects.toThrow('cache unavailable')
  })
})
