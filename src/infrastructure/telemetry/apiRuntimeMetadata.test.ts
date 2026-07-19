import { describe, expect, test } from 'bun:test'
import {
  calculateApiBuildAgeMinutes,
  getAnthropicEnvironmentMetadata,
  hasApiPrintFlag,
  isApiOutputTTY,
} from './apiRuntimeMetadata.js'

describe('API runtime metadata adapters', () => {
  test('calculates build age and rejects absent or malformed timestamps', () => {
    const buildTime = '2026-01-01T00:00:00.000Z'
    expect(
      calculateApiBuildAgeMinutes(
        buildTime,
        Date.parse('2026-01-01T00:02:30.000Z'),
      ),
    ).toBe(2)
    expect(calculateApiBuildAgeMinutes(undefined, 0)).toBeUndefined()
    expect(calculateApiBuildAgeMinutes('invalid', 0)).toBeUndefined()
  })

  test('reads only established Anthropic environment metadata', () => {
    expect(
      getAnthropicEnvironmentMetadata({
        ANTHROPIC_BASE_URL: 'https://api.example.test',
        ANTHROPIC_MODEL: 'model',
        ANTHROPIC_SMALL_FAST_MODEL: 'small',
        OTHER: 'ignored',
      }),
    ).toEqual({
      baseUrl: 'https://api.example.test',
      envModel: 'model',
      envSmallFastModel: 'small',
    })
  })

  test('detects print flags and normalizes TTY state', () => {
    expect(hasApiPrintFlag(['bun', 'claude', '-p'])).toBe(true)
    expect(hasApiPrintFlag(['bun', 'claude', '--print'])).toBe(true)
    expect(hasApiPrintFlag(['bun', 'claude'])).toBe(false)
    expect(isApiOutputTTY({ isTTY: true })).toBe(true)
    expect(isApiOutputTTY({ isTTY: undefined })).toBe(false)
  })
})
