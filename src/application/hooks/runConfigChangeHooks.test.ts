import { describe, expect, test } from 'bun:test'
import {
  createConfigChangeHookUseCase,
  type ConfigChangeHookDependencies,
} from './runConfigChangeHooks.js'

type BaseInput = { session_id: string }
type TestResult = { id: string; blocked: boolean }
type Execution = Parameters<
  ConfigChangeHookDependencies<BaseInput, TestResult>['executeHooks']
>[0]

function createHarness(
  results: TestResult[] = [],
  overrides: Partial<
    ConfigChangeHookDependencies<BaseInput, TestResult>
  > = {},
) {
  const events: string[] = []
  const executions: Execution[] = []
  const dependencies: ConfigChangeHookDependencies<BaseInput, TestResult> = {
    createBaseHookInput() {
      events.push('base-input')
      return { session_id: 'session-1' }
    },
    async executeHooks(input) {
      events.push('execute')
      executions.push(input)
      return results
    },
    defaultTimeoutMs: 600_000,
    ...overrides,
  }
  return {
    executeConfigChangeHooks: createConfigChangeHookUseCase(dependencies),
    events,
    executions,
  }
}

describe('ConfigChange Hook application use case', () => {
  test('builds input and preserves non-policy result identity', async () => {
    const first = { id: 'one', blocked: false }
    const second = { id: 'two', blocked: true }
    const results = [first, second]
    const harness = createHarness(results)

    const output = await harness.executeConfigChangeHooks(
      'project_settings',
      undefined,
    )
    expect(harness.events).toEqual(['base-input', 'execute'])
    expect(harness.executions).toEqual([
      {
        hookInput: {
          session_id: 'session-1',
          hook_event_name: 'ConfigChange',
          source: 'project_settings',
          file_path: undefined,
        },
        timeoutMs: 600_000,
        matchQuery: 'project_settings',
      },
    ])
    expect(output).toBe(results)
    expect(output[0]).toBe(first)
    expect(output[1]).toBe(second)
  })

  test('uses an explicit zero timeout and unblocks policy results', async () => {
    const blocked = { id: 'policy', blocked: true }
    const results = [blocked]
    const harness = createHarness(results)
    const output = await harness.executeConfigChangeHooks(
      'policy_settings',
      '/etc/claude-code/managed-settings.json',
      0,
    )

    expect(harness.executions[0]).toEqual({
      hookInput: {
        session_id: 'session-1',
        hook_event_name: 'ConfigChange',
        source: 'policy_settings',
        file_path: '/etc/claude-code/managed-settings.json',
      },
      timeoutMs: 0,
      matchQuery: 'policy_settings',
    })
    expect(output).toEqual([{ id: 'policy', blocked: false }])
    expect(output).not.toBe(results)
    expect(output[0]).not.toBe(blocked)
    expect(blocked.blocked).toBe(true)
  })

  test('propagates execution failures without applying policy', async () => {
    const failure = new Error('ConfigChange execution failed')
    const harness = createHarness([], {
      async executeHooks() {
        throw failure
      },
    })
    await expect(
      harness.executeConfigChangeHooks('skills', '/project/.claude/skills'),
    ).rejects.toBe(failure)
  })
})
