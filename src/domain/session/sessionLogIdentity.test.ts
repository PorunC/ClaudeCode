import { describe, expect, test } from 'bun:test'
import type { LogOption } from '../../types/logs.js'
import {
  getSessionIdFromLog,
  isLiteLog,
} from './sessionLogIdentity.js'

function log(overrides: Partial<LogOption> = {}): LogOption {
  return {
    date: '2026-07-20',
    messages: [],
    value: 0,
    created: new Date(0),
    modified: new Date(0),
    firstPrompt: '',
    messageCount: 0,
    isSidechain: false,
    ...overrides,
  }
}

describe('session log identity policy', () => {
  test('prefers the lite descriptor session ID', () => {
    expect(
      getSessionIdFromLog(
        log({
          sessionId: 'lite-session',
          messages: [{ sessionId: 'message-session' } as never],
        }),
      ),
    ).toBe('lite-session')
  })

  test('falls back to the first full message and preserves empty logs', () => {
    expect(
      getSessionIdFromLog(
        log({ messages: [{ sessionId: 'message-session' } as never] }),
      ),
    ).toBe('message-session')
    expect(getSessionIdFromLog(log())).toBeUndefined()
  })

  test('requires both an empty message list and a defined session ID', () => {
    expect(isLiteLog(log({ sessionId: 'lite-session' }))).toBe(true)
    expect(
      isLiteLog(
        log({
          sessionId: 'lite-session',
          messages: [{ sessionId: 'message-session' } as never],
        }),
      ),
    ).toBe(false)
    expect(isLiteLog(log())).toBe(false)
  })
})
