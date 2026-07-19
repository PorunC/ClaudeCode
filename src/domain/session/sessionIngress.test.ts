import { describe, expect, test } from 'bun:test'
import {
  collectTeleportPayloads,
  findLastEntryUuid,
  getFinalEntryUuid,
  getSessionConflictMessage,
  getSessionIngressRetryDelay,
  isSessionAppendSuccess,
  isTeleportCursorComplete,
  parseSessionLoglines,
} from './sessionIngress.js'

describe('session ingress domain policy', () => {
  test('calculates capped exponential append delays', () => {
    expect([
      getSessionIngressRetryDelay(1),
      getSessionIngressRetryDelay(2),
      getSessionIngressRetryDelay(5),
      getSessionIngressRetryDelay(10),
    ]).toEqual([500, 1000, 8000, 8000])
    expect(isSessionAppendSuccess(200)).toBe(true)
    expect(isSessionAppendSuccess(201)).toBe(true)
    expect(isSessionAppendSuccess(204)).toBe(false)
  })

  test('distinguishes final-entry hydration from conflict recovery', () => {
    const entries = [
      { uuid: 'first' },
      { uuid: 'second' },
      { type: 'summary' },
    ]
    expect(getFinalEntryUuid(entries)).toBeUndefined()
    expect(findLastEntryUuid(entries)).toBe('second')
    expect(findLastEntryUuid(null)).toBeUndefined()
  })

  test('validates logline envelopes without changing entry values', () => {
    const logs = [{ uuid: 'entry' }]
    expect(parseSessionLoglines({ loglines: logs })).toBe(logs)
    expect(parseSessionLoglines({ loglines: 'invalid' })).toBeNull()
    expect(parseSessionLoglines(null)).toBeNull()
  })

  test('projects conflict messages with the established fallback', () => {
    expect(
      getSessionConflictMessage({
        error: { message: 'server mismatch' },
      }),
    ).toBe('server mismatch')
    expect(getSessionConflictMessage({ error: {} })).toBe(
      'Concurrent modification detected',
    )
  })

  test('filters null teleport payloads and recognizes both terminal cursors', () => {
    expect(
      collectTeleportPayloads([
        { payload: { uuid: 'one' } },
        { payload: null },
        { payload: { uuid: 'two' } },
      ]),
    ).toEqual([{ uuid: 'one' }, { uuid: 'two' }])
    expect(isTeleportCursorComplete(undefined)).toBe(true)
    expect(isTeleportCursorComplete(null)).toBe(true)
    expect(isTeleportCursorComplete('next')).toBe(false)
  })
})
