import { describe, expect, test } from 'bun:test'
import { calculateShouldShowGrove, type GroveConfig } from './visibility.js'

const config: GroveConfig = {
  grove_enabled: true,
  domain_excluded: false,
  notice_is_grace_period: true,
  notice_reminder_frequency: 7,
}

describe('Grove visibility rules', () => {
  test('hides on API failure or after the user chooses', () => {
    expect(calculateShouldShowGrove({ success: false }, { success: true, data: config }, false, 0)).toBe(false)
    expect(
      calculateShouldShowGrove(
        {
          success: true,
          data: { grove_enabled: false, grove_notice_viewed_at: null },
        },
        { success: true, data: config },
        false,
        0,
      ),
    ).toBe(false)
  })

  test('shows immediately when forced or after the grace period', () => {
    const settings = {
      success: true as const,
      data: { grove_enabled: null, grove_notice_viewed_at: '2026-01-01' },
    }
    expect(
      calculateShouldShowGrove(settings, { success: true, data: config }, true, 0),
    ).toBe(true)
    expect(
      calculateShouldShowGrove(
        settings,
        {
          success: true,
          data: { ...config, notice_is_grace_period: false },
        },
        false,
        0,
      ),
    ).toBe(true)
  })

  test('uses the reminder interval during the grace period', () => {
    const viewedAt = Date.UTC(2026, 0, 1)
    const settings = {
      success: true as const,
      data: {
        grove_enabled: null,
        grove_notice_viewed_at: new Date(viewedAt).toISOString(),
      },
    }
    expect(
      calculateShouldShowGrove(
        settings,
        { success: true, data: config },
        false,
        viewedAt + 6 * 24 * 60 * 60 * 1000,
      ),
    ).toBe(false)
    expect(
      calculateShouldShowGrove(
        settings,
        { success: true, data: config },
        false,
        viewedAt + 7 * 24 * 60 * 60 * 1000,
      ),
    ).toBe(true)
  })
})
