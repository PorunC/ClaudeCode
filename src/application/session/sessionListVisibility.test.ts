import { describe, expect, test } from 'bun:test'
import type { LogOption } from '../../types/logs.js'
import {
  isSessionListEntryVisible,
  type SessionListVisibilityDependencies,
} from './sessionListVisibility.js'

function createLog(overrides: Partial<LogOption> = {}): LogOption {
  return {
    sessionId: 'other-session',
    messages: [],
    firstPrompt: '',
    ...overrides,
  } as LogOption
}

function createDependencies(
  events: unknown[],
  firstText?: string,
): SessionListVisibilityDependencies {
  return {
    getCurrentSessionId: () => {
      events.push(['session'])
      return 'current-session'
    },
    getFirstMeaningfulUserText: messages => {
      events.push(['first-text', messages])
      return firstText
    },
  }
}

describe('session list visibility application policy', () => {
  test('keeps the current session without parsing messages', () => {
    const events: unknown[] = []
    const log = createLog({ sessionId: 'current-session' })

    expect(isSessionListEntryVisible(createDependencies(events), log)).toBe(
      true,
    )
    expect(events).toEqual([['session']])
  })

  test('keeps a custom title without parsing messages', () => {
    const events: unknown[] = []
    const log = createLog({ customTitle: 'Named session' })

    expect(isSessionListEntryVisible(createDependencies(events), log)).toBe(
      true,
    )
    expect(events).toEqual([['session']])
  })

  test('keeps a meaningful user message', () => {
    const events: unknown[] = []
    const log = createLog()

    expect(
      isSessionListEntryVisible(
        createDependencies(events, 'User request'),
        log,
      ),
    ).toBe(true)
    expect(events).toEqual([
      ['session'],
      ['first-text', log.messages],
    ])
  })

  test('falls back to the stored first prompt after message parsing', () => {
    const events: unknown[] = []
    const log = createLog({ firstPrompt: 'Stored prompt' })

    expect(isSessionListEntryVisible(createDependencies(events), log)).toBe(
      true,
    )
    expect(events).toEqual([
      ['session'],
      ['first-text', log.messages],
    ])
  })

  test('hides a session without any meaningful title source', () => {
    const events: unknown[] = []

    expect(
      isSessionListEntryVisible(createDependencies(events), createLog()),
    ).toBe(false)
    expect(events.map(event => (event as unknown[])[0])).toEqual([
      'session',
      'first-text',
    ])
  })
})
