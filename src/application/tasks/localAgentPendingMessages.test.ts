import { describe, expect, test } from 'bun:test'
import { drainPendingMessages } from './localAgentPendingMessages.js'

type TestState = {
  tasks: Record<string, object | undefined>
  revision: number
}

describe('local agent pending message application flow', () => {
  test('returns without updating missing, non-agent, or empty tasks', () => {
    for (const task of [
      undefined,
      { type: 'local_bash', pendingMessages: ['ignored'] },
      { type: 'local_agent', pendingMessages: [] },
    ]) {
      const state: TestState = {
        tasks: task === undefined ? {} : { agent: task },
        revision: 1,
      }
      let updateCount = 0

      expect(
        drainPendingMessages(
          'agent',
          () => state,
          () => {
            updateCount += 1
          },
        ),
      ).toEqual([])
      expect(updateCount).toBe(0)
    }
  })

  test('returns the observed queue and clears the current task state', () => {
    const observedMessages = ['first']
    const observed: TestState = {
      tasks: {
        agent: { type: 'local_agent', pendingMessages: observedMessages },
      },
      revision: 1,
    }
    let current: TestState = {
      tasks: {
        agent: {
          type: 'local_agent',
          pendingMessages: ['first', 'arrived during update'],
        },
      },
      revision: 2,
    }

    const drained = drainPendingMessages(
      'agent',
      () => observed,
      updater => {
        current = updater(current)
      },
    )

    expect(drained).toBe(observedMessages)
    expect(current).toEqual({
      tasks: {
        agent: { type: 'local_agent', pendingMessages: [] },
      },
      revision: 2,
    })
  })

  test('preserves current state when the task disappears before update', () => {
    const observed: TestState = {
      tasks: {
        agent: { type: 'local_agent', pendingMessages: ['message'] },
      },
      revision: 1,
    }
    const current: TestState = { tasks: {}, revision: 2 }
    let updated: TestState | undefined

    expect(
      drainPendingMessages(
        'agent',
        () => observed,
        updater => {
          updated = updater(current)
        },
      ),
    ).toEqual(['message'])
    expect(updated).toBe(current)
  })
})
