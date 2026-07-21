import { describe, expect, test } from 'bun:test'
import {
  resolveAuthStatus,
  type AuthStatusFacts,
  type AuthMethod,
} from './status.js'

function facts(
  overrides: Partial<AuthStatusFacts> = {},
): AuthStatusFacts {
  return {
    authTokenSource: 'none',
    hasToken: false,
    apiKeySource: 'none',
    hasApiKeyEnvironmentVariable: false,
    isUsingThirdPartyServices: false,
    ...overrides,
  }
}

describe('auth status domain rules', () => {
  test('preserves authentication method priority', () => {
    const cases: Array<{
      input: Partial<AuthStatusFacts>
      expected: AuthMethod
    }> = [
      {
        input: {
          isUsingThirdPartyServices: true,
          authTokenSource: 'claude.ai',
          apiKeySource: 'ANTHROPIC_API_KEY',
        },
        expected: 'third_party',
      },
      {
        input: { authTokenSource: 'claude.ai' },
        expected: 'claude.ai',
      },
      {
        input: { authTokenSource: 'apiKeyHelper' },
        expected: 'api_key_helper',
      },
      {
        input: { authTokenSource: 'CLAUDE_CODE_OAUTH_TOKEN' },
        expected: 'oauth_token',
      },
      {
        input: { apiKeySource: 'ANTHROPIC_API_KEY' },
        expected: 'api_key',
      },
      {
        input: { hasApiKeyEnvironmentVariable: true },
        expected: 'api_key',
      },
      {
        input: { apiKeySource: '/login managed key' },
        expected: 'claude.ai',
      },
      { input: {}, expected: 'none' },
    ]

    for (const testCase of cases) {
      expect(resolveAuthStatus(facts(testCase.input)).authMethod).toBe(
        testCase.expected,
      )
    }
  })

  test('derives login and API key source independently', () => {
    expect(resolveAuthStatus(facts())).toEqual({
      loggedIn: false,
      authMethod: 'none',
      resolvedApiKeySource: null,
    })
    expect(
      resolveAuthStatus(
        facts({
          hasToken: true,
          apiKeySource: 'none',
          hasApiKeyEnvironmentVariable: true,
        }),
      ),
    ).toEqual({
      loggedIn: true,
      authMethod: 'api_key',
      resolvedApiKeySource: 'ANTHROPIC_API_KEY',
    })
    expect(
      resolveAuthStatus(facts({ apiKeySource: 'apiKeyHelper' })),
    ).toMatchObject({
      loggedIn: true,
      resolvedApiKeySource: 'apiKeyHelper',
    })
  })
})
