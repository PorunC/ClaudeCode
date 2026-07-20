import { describe, expect, test } from 'bun:test'
import {
  createSessionTagUseCase,
  type SessionTagDependencies,
} from './toggleSessionTag.js'

function createDependencies(
  events: unknown[],
  overrides: Partial<SessionTagDependencies> = {},
): SessionTagDependencies {
  return {
    normalizeTag: tag => {
      events.push(['normalize', tag])
      return tag.replaceAll('\u200b', '')
    },
    getSessionId: () => {
      events.push(['session'])
      return 'session-1'
    },
    getCurrentTag: sessionId => {
      events.push(['current', sessionId])
      return undefined
    },
    persistTag: async (sessionId, tag) => {
      events.push(['persist', sessionId, tag])
    },
    trackTagAdded: isReplacing => events.push(['added', isReplacing]),
    trackRemovalPrompted: () => events.push(['prompted']),
    trackRemovalConfirmed: () => events.push(['confirmed']),
    trackRemovalCancelled: () => events.push(['cancelled']),
    ...overrides,
  }
}

describe('session tag application flow', () => {
  test('normalizes before rejecting a missing session', async () => {
    const events: unknown[] = []
    const useCase = createSessionTagUseCase(
      createDependencies(events, {
        getSessionId: () => {
          events.push(['session'])
          return ''
        },
      }),
    )

    await expect(useCase.toggle(' review ')).resolves.toEqual({
      kind: 'no-active-session',
    })
    expect(events).toEqual([
      ['normalize', ' review '],
      ['session'],
    ])
  })

  test('rejects a sanitized empty tag before reading metadata', async () => {
    const events: unknown[] = []
    const useCase = createSessionTagUseCase(createDependencies(events))

    await expect(useCase.toggle('\u200b ')).resolves.toEqual({
      kind: 'empty-tag',
    })
    expect(events).toEqual([
      ['normalize', '\u200b '],
      ['session'],
    ])
  })

  test('prompts when the normalized tag matches current metadata', async () => {
    const events: unknown[] = []
    const useCase = createSessionTagUseCase(
      createDependencies(events, {
        getCurrentTag: sessionId => {
          events.push(['current', sessionId])
          return 'review'
        },
      }),
    )

    await expect(useCase.toggle(' review ')).resolves.toEqual({
      kind: 'removal-confirmation',
      sessionId: 'session-1',
      tag: 'review',
    })
    expect(events).toEqual([
      ['normalize', ' review '],
      ['session'],
      ['current', 'session-1'],
      ['prompted'],
    ])
  })

  test('tracks replacement before persisting a new tag', async () => {
    const events: unknown[] = []
    const useCase = createSessionTagUseCase(
      createDependencies(events, {
        getCurrentTag: sessionId => {
          events.push(['current', sessionId])
          return 'old-tag'
        },
      }),
    )

    await expect(useCase.toggle('new-tag')).resolves.toEqual({
      kind: 'tagged',
      tag: 'new-tag',
    })
    expect(events).toEqual([
      ['normalize', 'new-tag'],
      ['session'],
      ['current', 'session-1'],
      ['added', true],
      ['persist', 'session-1', 'new-tag'],
    ])
  })

  test('tracks confirmation and cancellation on their original paths', async () => {
    const events: unknown[] = []
    const useCase = createSessionTagUseCase(createDependencies(events))

    await useCase.confirmRemoval('session-1')
    useCase.cancelRemoval()

    expect(events).toEqual([
      ['confirmed'],
      ['persist', 'session-1', ''],
      ['cancelled'],
    ])
  })

  test('does not hide a tag persistence failure', async () => {
    const events: unknown[] = []
    const failure = new Error('write failed')
    const useCase = createSessionTagUseCase(
      createDependencies(events, {
        persistTag: async () => {
          events.push(['persist-error'])
          throw failure
        },
      }),
    )

    await expect(useCase.toggle('review')).rejects.toBe(failure)
    expect(events).toEqual([
      ['normalize', 'review'],
      ['session'],
      ['current', 'session-1'],
      ['added', false],
      ['persist-error'],
    ])
  })
})
