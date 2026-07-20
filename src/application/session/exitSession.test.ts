import { describe, expect, test } from 'bun:test'
import {
  requestSessionExit,
  type ExitSessionDependencies,
} from './exitSession.js'

function createDependencies(
  overrides: Partial<ExitSessionDependencies> = {},
): ExitSessionDependencies {
  return {
    backgroundSessionsEnabled: false,
    isBackgroundSession: () => false,
    isWorktreeSessionActive: () => false,
    detachBackgroundClient: () => {},
    getGoodbyeMessage: () => 'Goodbye!',
    shutdown: async () => {},
    ...overrides,
  }
}

describe('session exit application flow', () => {
  test('short-circuits background session detection when the gate is disabled', async () => {
    const events: string[] = []
    const result = await requestSessionExit(
      createDependencies({
        isBackgroundSession: () => {
          throw new Error('disabled gate must skip background detection')
        },
        isWorktreeSessionActive: () => {
          events.push('worktree')
          return true
        },
      }),
      {
        completeCommand: () => events.push('complete'),
      },
    )

    expect(result.kind).toBe('worktree-exit-required')
    expect(events).toEqual(['worktree'])
  })

  test('completes the command before detaching a background client', async () => {
    const events: string[] = []
    const result = await requestSessionExit(
      createDependencies({
        backgroundSessionsEnabled: true,
        isBackgroundSession: () => {
          events.push('background')
          return true
        },
        isWorktreeSessionActive: () => {
          throw new Error('background exit must skip worktree detection')
        },
        detachBackgroundClient: () => events.push('detach'),
        getGoodbyeMessage: () => {
          throw new Error('background exit must not format a message')
        },
        shutdown: async () => {
          throw new Error('background exit must not shut down the session')
        },
      }),
      {
        completeCommand: message => events.push(`complete:${message}`),
      },
    )

    expect(result).toEqual({ kind: 'completed' })
    expect(events).toEqual(['background', 'complete:undefined', 'detach'])
  })

  test('defers worktree completion and preserves an explicit result message', async () => {
    const events: string[] = []
    const result = await requestSessionExit(
      createDependencies({
        isWorktreeSessionActive: () => {
          events.push('worktree')
          return true
        },
        getGoodbyeMessage: () => {
          throw new Error('an explicit worktree result must remain authoritative')
        },
        shutdown: async (exitCode, reason) => {
          events.push(`shutdown:${exitCode}:${reason}`)
        },
      }),
      {
        completeCommand: message => events.push(`complete:${message}`),
      },
    )

    expect(result.kind).toBe('worktree-exit-required')
    expect(events).toEqual(['worktree'])
    if (result.kind !== 'worktree-exit-required') {
      throw new Error('expected worktree completion')
    }

    await result.completeExit('Worktree kept')

    expect(events).toEqual([
      'worktree',
      'complete:Worktree kept',
      'shutdown:0:prompt_input_exit',
    ])
  })

  test('formats and publishes a normal exit before graceful shutdown', async () => {
    const events: string[] = []
    const result = await requestSessionExit(
      createDependencies({
        backgroundSessionsEnabled: true,
        isBackgroundSession: () => {
          events.push('background')
          return false
        },
        isWorktreeSessionActive: () => {
          events.push('worktree')
          return false
        },
        getGoodbyeMessage: () => {
          events.push('goodbye')
          return 'See ya!'
        },
        shutdown: async (exitCode, reason) => {
          events.push(`shutdown:${exitCode}:${reason}`)
        },
      }),
      {
        completeCommand: message => events.push(`complete:${message}`),
      },
    )

    expect(result).toEqual({ kind: 'completed' })
    expect(events).toEqual([
      'background',
      'worktree',
      'goodbye',
      'complete:See ya!',
      'shutdown:0:prompt_input_exit',
    ])
  })
})
