import { describe, expect, test } from 'bun:test'
import {
  aggregateApiMetrics,
  type ApiMetricsEntry,
} from './apiMetrics.js'

const entry = (overrides: Partial<ApiMetricsEntry> = {}): ApiMetricsEntry => ({
  ttftMs: 125,
  firstTokenTime: 1_000,
  lastTokenTime: 3_000,
  responseLengthBaseline: 100,
  endResponseLength: 500,
  ...overrides,
})

describe('API metrics aggregation', () => {
  test('projects a single request without P50 aggregation', () => {
    expect(aggregateApiMetrics([entry()])).toEqual({
      ttftMs: 125,
      otps: 50,
      isP50: false,
    })
  })

  test('uses rounded medians across multiple requests', () => {
    expect(
      aggregateApiMetrics([
        entry({ ttftMs: 300, endResponseLength: 900 }),
        entry({ ttftMs: 100, endResponseLength: 500 }),
        entry({ ttftMs: 200, endResponseLength: 700 }),
      ]),
    ).toEqual({
      ttftMs: 200,
      otps: 75,
      isP50: true,
    })

    expect(
      aggregateApiMetrics([
        entry({ ttftMs: 101 }),
        entry({ ttftMs: 200, firstTokenTime: 1_000, lastTokenTime: 2_000 }),
      ]),
    ).toEqual({
      ttftMs: 151,
      otps: 75,
      isP50: true,
    })
  })

  test('returns zero OTPS when no sampling time elapsed', () => {
    expect(
      aggregateApiMetrics([
        entry({ firstTokenTime: 2_000, lastTokenTime: 2_000 }),
      ]),
    ).toEqual({
      ttftMs: 125,
      otps: 0,
      isP50: false,
    })
  })

  test('returns null for an empty turn', () => {
    expect(aggregateApiMetrics([])).toBeNull()
  })
})
