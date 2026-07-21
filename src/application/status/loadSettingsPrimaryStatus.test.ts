import { describe, expect, test } from 'bun:test'
import { createLoadSettingsPrimaryStatusUseCase } from './loadSettingsPrimaryStatus.js'

const authStatus = {
  account: {
    accountInfo: { subscription: 'Pro' },
    isDemo: false,
  },
  apiProvider: {
    apiProvider: 'bedrock' as const,
    awsRegion: 'us-east-1',
  },
}

describe('Settings primary status application loading', () => {
  test('loads every primary status fact sequentially', () => {
    const events: string[] = []
    const loadPrimaryStatus = createLoadSettingsPrimaryStatusUseCase({
      getSessionId: () => {
        events.push('session-id')
        return 'session-123'
      },
      getSessionTitle: () => {
        events.push('session-title')
        return 'Primary session'
      },
      getCwd: () => {
        events.push('cwd')
        return '/workspace'
      },
      loadAuthStatus: () => {
        events.push('auth-status')
        return authStatus
      },
    })

    expect(loadPrimaryStatus()).toEqual({
      sessionId: 'session-123',
      sessionTitle: 'Primary session',
      cwd: '/workspace',
      authStatus,
    })
    expect(events).toEqual([
      'session-id',
      'session-title',
      'cwd',
      'auth-status',
    ])
  })

  test('preserves failures and does not run later readers', () => {
    const steps = ['session-id', 'session-title', 'cwd', 'auth-status'] as const

    for (const failingStep of steps) {
      const failure = new Error(`${failingStep} failed`)
      const events: string[] = []
      const read = <Value>(step: (typeof steps)[number], value: Value) => {
        events.push(step)
        if (step === failingStep) throw failure
        return value
      }
      const loadPrimaryStatus = createLoadSettingsPrimaryStatusUseCase({
        getSessionId: () => read('session-id', 'session-123'),
        getSessionTitle: () => read('session-title', undefined),
        getCwd: () => read('cwd', '/workspace'),
        loadAuthStatus: () => read('auth-status', authStatus),
      })

      expect(() => loadPrimaryStatus()).toThrow(failure)
      expect(events).toEqual(steps.slice(0, steps.indexOf(failingStep) + 1))
    }
  })
})
