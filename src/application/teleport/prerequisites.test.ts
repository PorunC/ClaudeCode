import { describe, expect, test } from 'bun:test'
import {
  ensureTeleportPrerequisites,
  type TeleportLocalErrorType,
} from './prerequisites.js'

describe('teleport prerequisite application flow', () => {
  test('does not log or present when no prerequisites are blocked', async () => {
    const events: string[] = []

    await ensureTeleportPrerequisites({
      detectErrors: async () => {
        events.push('detect')
        return new Set()
      },
      logDetected: () => events.push('log'),
      logResolved: () => events.push('resolved'),
      presentErrors: async () => {
        events.push('present')
      },
    })

    expect(events).toEqual(['detect'])
  })

  test('logs the detected errors before presenting ignored prerequisites', async () => {
    const events: string[] = []
    const errors = new Set<TeleportLocalErrorType>([
      'needsLogin',
      'needsGitStash',
    ])
    const ignored = new Set<TeleportLocalErrorType>(['needsGitStash'])

    await ensureTeleportPrerequisites(
      {
        detectErrors: async () => {
          events.push('detect')
          return errors
        },
        logDetected: (detected, errorsToIgnore) => {
          expect(detected).toBe(errors)
          expect(errorsToIgnore).toBe(ignored)
          events.push('log')
        },
        logResolved: detected => {
          expect(detected).toBe(errors)
          events.push('resolved')
        },
        presentErrors: async errorsToIgnore => {
          expect(errorsToIgnore).toBe(ignored)
          events.push('present')
        },
      },
      ignored,
    )

    expect(events).toEqual(['detect', 'log', 'present', 'resolved'])
  })
})
