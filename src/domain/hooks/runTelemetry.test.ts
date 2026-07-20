import { describe, expect, test } from 'bun:test'
import { buildHookRunTelemetrySummary } from './runTelemetry.js'

const officialMarketplaces = new Set(['official-marketplace'])

describe('Hook run telemetry domain policy', () => {
  test('excludes only internal callbacks and counts every user Hook type', () => {
    const summary = buildHookRunTelemetrySummary(
      [
        { hook: { type: 'callback', internal: true } },
        { hook: { type: 'callback', internal: false } },
        { hook: { type: 'command', internal: true } },
        { hook: { type: 'command' } },
        { hook: { type: 'prompt' } },
        { hook: { type: 'http' } },
      ],
      officialMarketplaces,
    )

    expect(summary).toEqual({
      userHookCount: 5,
      hookTypeCounts: {
        callback: 1,
        command: 2,
        prompt: 1,
        http: 1,
      },
      pluginHookCounts: undefined,
    })
  })

  test('retains official plugin IDs and collapses all other names', () => {
    const summary = buildHookRunTelemetrySummary(
      [
        {
          hook: { type: 'command' },
          pluginId: 'formatter@official-marketplace',
        },
        {
          hook: { type: 'prompt' },
          pluginId: 'reviewer@official-marketplace',
        },
        {
          hook: { type: 'http' },
          pluginId: 'private@company-marketplace',
        },
        {
          hook: { type: 'agent' },
          pluginId: '@official-marketplace',
        },
        {
          hook: { type: 'callback', internal: true },
          pluginId: 'hidden@official-marketplace',
        },
      ],
      officialMarketplaces,
    )

    expect(summary.pluginHookCounts).toEqual({
      'formatter@official-marketplace': 1,
      'reviewer@official-marketplace': 1,
      'third-party': 2,
    })
    expect(summary.pluginHookCounts).not.toHaveProperty(
      'private@company-marketplace',
    )
    expect(summary.pluginHookCounts).not.toHaveProperty(
      'hidden@official-marketplace',
    )
  })

  test('returns empty stable dimensions for an internal-only batch', () => {
    expect(
      buildHookRunTelemetrySummary(
        [{ hook: { type: 'callback', internal: true } }],
        officialMarketplaces,
      ),
    ).toEqual({
      userHookCount: 0,
      hookTypeCounts: {},
      pluginHookCounts: undefined,
    })
  })
})
