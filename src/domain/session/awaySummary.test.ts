import { describe, expect, test } from 'bun:test'
import { hasSummarySinceLastUserTurn } from './awaySummary.js'

describe('away summary history rules', () => {
  test('finds an away summary after the latest user-authored turn', () => {
    expect(
      hasSummarySinceLastUserTurn([
        { type: 'user' },
        { type: 'assistant' },
        { type: 'system', subtype: 'away_summary' },
      ]),
    ).toBe(true)
  })

  test('allows a new summary after the next real user turn', () => {
    expect(
      hasSummarySinceLastUserTurn([
        { type: 'system', subtype: 'away_summary' },
        { type: 'user' },
        { type: 'assistant' },
      ]),
    ).toBe(false)
  })

  test('ignores meta and compact-summary user envelopes as turn boundaries', () => {
    expect(
      hasSummarySinceLastUserTurn([
        { type: 'system', subtype: 'away_summary' },
        { type: 'user', isMeta: true },
        { type: 'user', isCompactSummary: true },
      ]),
    ).toBe(true)
  })

  test('returns false when no prior away summary exists', () => {
    expect(
      hasSummarySinceLastUserTurn([
        { type: 'assistant' },
        { type: 'system', subtype: 'turn_duration' },
      ]),
    ).toBe(false)
  })
})
