import { describe, expect, test } from 'bun:test'
import {
  OAUTH_EXPIRATION_BUFFER_MS,
  isOAuthTokenExpiredAt,
  parseOAuthScopes,
  shouldUseClaudeAIAuth,
} from './oauth.js'

describe('OAuth domain rules', () => {
  test('recognizes Claude AI inference scope', () => {
    expect(shouldUseClaudeAIAuth(undefined)).toBe(false)
    expect(shouldUseClaudeAIAuth(['user:profile'])).toBe(false)
    expect(
      shouldUseClaudeAIAuth(['user:profile', 'user:inference']),
    ).toBe(true)
  })

  test('parses space-separated scopes and drops empty segments', () => {
    expect(parseOAuthScopes()).toEqual([])
    expect(parseOAuthScopes(' user:profile  user:inference ')).toEqual([
      'user:profile',
      'user:inference',
    ])
  })

  test('applies the established five-minute expiration buffer', () => {
    const now = 1_000_000
    expect(isOAuthTokenExpiredAt(null, now)).toBe(false)
    expect(isOAuthTokenExpiredAt(undefined, now)).toBe(false)
    expect(
      isOAuthTokenExpiredAt(now + OAUTH_EXPIRATION_BUFFER_MS + 1, now),
    ).toBe(false)
    expect(
      isOAuthTokenExpiredAt(now + OAUTH_EXPIRATION_BUFFER_MS, now),
    ).toBe(true)
  })
})
