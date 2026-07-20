import { describe, expect, test } from 'bun:test'
import {
  createNotificationHookUseCase,
  type NotificationHookDependencies,
} from './runNotificationHooks.js'

type BaseInput = { session_id: string; permission_mode?: string }
type Dependencies = NotificationHookDependencies<BaseInput>
type Execution = Parameters<Dependencies['executeHooks']>[0]

function createHarness(overrides: Partial<Dependencies> = {}) {
  const events: string[] = []
  const executions: Execution[] = []
  const dependencies: Dependencies = {
    createBaseHookInput() {
      events.push('base-input')
      return { session_id: 'session-1', permission_mode: undefined }
    },
    async executeHooks(input) {
      events.push('execute')
      executions.push(input)
      return [{ ignored: true }]
    },
    defaultTimeoutMs: 600_000,
    ...overrides,
  }
  return {
    executeNotificationHooks: createNotificationHookUseCase(dependencies),
    events,
    executions,
  }
}

describe('Notification Hook application use case', () => {
  test('builds the exact input and awaits execution with the default timeout', async () => {
    const harness = createHarness()

    await expect(
      harness.executeNotificationHooks({
        message: 'Authentication completed',
        title: 'MCP',
        notificationType: 'elicitation_complete',
      }),
    ).resolves.toBeUndefined()

    expect(harness.executions).toEqual([
      {
        hookInput: {
          session_id: 'session-1',
          permission_mode: undefined,
          hook_event_name: 'Notification',
          message: 'Authentication completed',
          title: 'MCP',
          notification_type: 'elicitation_complete',
        },
        timeoutMs: 600_000,
        matchQuery: 'elicitation_complete',
      },
    ])
    expect(harness.events).toEqual(['base-input', 'execute'])
  })

  test('preserves an omitted title and explicit zero timeout', async () => {
    const harness = createHarness()

    await harness.executeNotificationHooks(
      { message: 'Waiting for input', notificationType: 'idle_prompt' },
      0,
    )

    expect(harness.executions[0]).toEqual({
      hookInput: {
        session_id: 'session-1',
        permission_mode: undefined,
        hook_event_name: 'Notification',
        message: 'Waiting for input',
        title: undefined,
        notification_type: 'idle_prompt',
      },
      timeoutMs: 0,
      matchQuery: 'idle_prompt',
    })
  })

  test('propagates base-input and execution failures', async () => {
    const baseFailure = new Error('base input failed')
    const executionFailure = new Error('execution failed')

    await expect(
      createHarness({
        createBaseHookInput() {
          throw baseFailure
        },
      }).executeNotificationHooks({
        message: 'first',
        notificationType: 'first',
      }),
    ).rejects.toBe(baseFailure)

    await expect(
      createHarness({
        async executeHooks() {
          throw executionFailure
        },
      }).executeNotificationHooks({
        message: 'second',
        notificationType: 'second',
      }),
    ).rejects.toBe(executionFailure)
  })
})
