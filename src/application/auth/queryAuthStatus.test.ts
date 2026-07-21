import { describe, expect, test } from 'bun:test'
import {
  createQueryAuthStatusUseCase,
  type QueryAuthStatusDependencies,
} from './queryAuthStatus.js'

function createDependencies(
  events: string[] = [],
  overrides: Partial<QueryAuthStatusDependencies> = {},
): QueryAuthStatusDependencies {
  return {
    getAuthTokenStatus: () => {
      events.push('token')
      return { source: 'none', hasToken: false }
    },
    getAPIKeySource: () => {
      events.push('api-key')
      return 'none'
    },
    hasAPIKeyEnvironmentVariable: () => {
      events.push('api-key-env')
      return false
    },
    getOAuthAccount: () => {
      events.push('oauth-account')
      return undefined
    },
    getSubscriptionType: () => {
      events.push('subscription')
      return null
    },
    isUsingThirdPartyServices: () => {
      events.push('third-party')
      return false
    },
    getAPIProvider: () => {
      events.push('provider')
      return 'firstParty'
    },
    loadDetailedAuthStatus: () => {
      events.push('details')
      return {
        account: { accountInfo: undefined, isDemo: false },
        apiProvider: { apiProvider: 'firstParty' },
      }
    },
    ...overrides,
  }
}

describe('auth status application query', () => {
  test('loads JSON facts in the established order without detailed status', () => {
    const events: string[] = []
    const query = createQueryAuthStatusUseCase(createDependencies(events))

    expect(query({ json: true })).toEqual({
      format: 'json',
      summary: {
        loggedIn: false,
        authMethod: 'none',
        resolvedApiKeySource: null,
        apiProvider: 'firstParty',
        hasApiKeyEnvironmentVariable: false,
        oauthAccount: undefined,
        subscriptionType: null,
      },
      exitCode: 1,
    })
    expect(events).toEqual([
      'token',
      'api-key',
      'api-key-env',
      'oauth-account',
      'subscription',
      'third-party',
      'provider',
    ])
  })

  test('loads detailed text status instead of an extra provider read', () => {
    const events: string[] = []
    const detailedStatus = {
      account: {
        accountInfo: { subscription: 'Pro' },
        isDemo: false,
      },
      apiProvider: {
        apiProvider: 'bedrock' as const,
        awsRegion: 'us-east-1',
      },
    }
    const query = createQueryAuthStatusUseCase(
      createDependencies(events, {
        getAuthTokenStatus: () => {
          events.push('token')
          return { source: 'claude.ai', hasToken: true }
        },
        getOAuthAccount: () => {
          events.push('oauth-account')
          return { emailAddress: 'dev@example.com' }
        },
        getSubscriptionType: () => {
          events.push('subscription')
          return 'pro'
        },
        loadDetailedAuthStatus: () => {
          events.push('details')
          return detailedStatus
        },
      }),
    )

    expect(query({ text: true, json: true })).toEqual({
      format: 'text',
      summary: {
        loggedIn: true,
        authMethod: 'claude.ai',
        resolvedApiKeySource: null,
        apiProvider: 'bedrock',
        hasApiKeyEnvironmentVariable: false,
        oauthAccount: { emailAddress: 'dev@example.com' },
        subscriptionType: 'pro',
      },
      detailedStatus,
      exitCode: 0,
    })
    expect(events).toEqual([
      'token',
      'api-key',
      'api-key-env',
      'oauth-account',
      'subscription',
      'third-party',
      'details',
    ])
  })

  test('preserves third-party login and explicit API key source', () => {
    const query = createQueryAuthStatusUseCase(
      createDependencies([], {
        getAPIKeySource: () => 'apiKeyHelper',
        isUsingThirdPartyServices: () => true,
        getAPIProvider: () => 'vertex',
      }),
    )

    expect(query({}).summary).toMatchObject({
      loggedIn: true,
      authMethod: 'third_party',
      resolvedApiKeySource: 'apiKeyHelper',
      apiProvider: 'vertex',
    })
  })
})
