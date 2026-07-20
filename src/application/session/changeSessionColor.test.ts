import { describe, expect, test } from 'bun:test'
import {
  changeSessionColor,
  type ChangeSessionColorDependencies,
} from './changeSessionColor.js'

function createDependencies(
  events: unknown[],
  overrides: Partial<ChangeSessionColorDependencies> = {},
): ChangeSessionColorDependencies {
  return {
    isTeammate: () => {
      events.push(['teammate'])
      return false
    },
    getSessionId: () => {
      events.push(['session'])
      return 'session-1'
    },
    persistColor: async (sessionId, color) => {
      events.push(['persist', sessionId, color])
    },
    ...overrides,
  }
}

describe('change session color application flow', () => {
  test('rejects teammates before reading command state', async () => {
    const events: unknown[] = []

    await expect(
      changeSessionColor(
        createDependencies(events, { isTeammate: () => true }),
        'red',
      ),
    ).resolves.toEqual({ kind: 'forbidden-for-teammate' })
    expect(events).toEqual([])
  })

  test('returns missing and invalid results without session persistence', async () => {
    const missingEvents: unknown[] = []
    await expect(
      changeSessionColor(createDependencies(missingEvents), ' '),
    ).resolves.toEqual({ kind: 'missing-color' })
    expect(missingEvents).toEqual([['teammate']])

    const invalidEvents: unknown[] = []
    await expect(
      changeSessionColor(createDependencies(invalidEvents), ' MAUVE '),
    ).resolves.toEqual({ kind: 'invalid-color', color: 'mauve' })
    expect(invalidEvents).toEqual([['teammate']])
  })

  test('persists the default sentinel before returning reset', async () => {
    const events: unknown[] = []

    await expect(
      changeSessionColor(createDependencies(events), 'gray'),
    ).resolves.toEqual({ kind: 'reset' })
    expect(events).toEqual([
      ['teammate'],
      ['session'],
      ['persist', 'session-1', 'default'],
    ])
  })

  test('persists a normalized supported color', async () => {
    const events: unknown[] = []

    await expect(
      changeSessionColor(createDependencies(events), ' BLUE '),
    ).resolves.toEqual({ kind: 'changed', color: 'blue' })
    expect(events).toEqual([
      ['teammate'],
      ['session'],
      ['persist', 'session-1', 'blue'],
    ])
  })

  test('leaves persistence failures visible', async () => {
    const failure = new Error('write failed')

    await expect(
      changeSessionColor(
        createDependencies([], {
          persistColor: async () => {
            throw failure
          },
        }),
        'red',
      ),
    ).rejects.toBe(failure)
  })
})
