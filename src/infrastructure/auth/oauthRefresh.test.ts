import { describe, expect, test } from 'bun:test'
import type { OAuthTokenExchangeResponse } from '../../services/oauth/types.js'
import {
  type OAuthRefreshRuntimeDependencies,
  type OAuthRefreshStateDependencies,
  fetchProfileInfo,
  refreshOAuthTokenWithState,
} from './oauthRefresh.js'

function successfulResponse(
  overrides: Record<string, unknown> = {},
): OAuthTokenExchangeResponse {
  return {
    access_token: 'new-access-token',
    expires_in: 3600,
    scope: 'user:profile user:inference',
    ...overrides,
  } as OAuthTokenExchangeResponse
}

function createRuntime(
  events: Array<{ feature: string; metadata: Record<string, unknown> }>,
  overrides: Partial<OAuthRefreshRuntimeDependencies> = {},
): OAuthRefreshRuntimeDependencies {
  return {
    requestTokenRefresh: async () => ({
      status: 200,
      statusText: 'OK',
      data: successfulResponse(),
    }),
    fetchProfileInfo: async () => ({
      subscriptionType: null,
      rateLimitTier: null,
      hasExtraUsageEnabled: null,
      billingType: null,
    }),
    now: () => 1_000_000,
    recordEvent: (feature, metadata) => {
      events.push({ feature, metadata })
    },
    getErrorResponseBody: () => undefined,
    ...overrides,
  }
}

describe('OAuth refresh infrastructure', () => {
  test('maps profile data without auth or config dependencies', async () => {
    const events: string[] = []
    const rawProfile = {
      account: {
        display_name: 'Ada',
        created_at: '2025-01-01',
      },
      organization: {
        organization_type: 'claude_team',
        rate_limit_tier: 'tier-1',
        has_extra_usage_enabled: true,
        billing_type: 'stripe',
        subscription_created_at: '2025-02-01',
      },
    }

    const result = await fetchProfileInfo('access-token', {
      fetchProfile: async () => rawProfile,
      recordSuccess: () => events.push('success'),
    })

    expect(result).toEqual({
      subscriptionType: 'team',
      displayName: 'Ada',
      rateLimitTier: 'tier-1',
      hasExtraUsageEnabled: true,
      billingType: 'stripe',
      accountCreatedAt: '2025-01-01',
      subscriptionCreatedAt: '2025-02-01',
      rawProfile,
    })
    expect(events).toEqual(['success'])
  })

  test('reuses complete stored profile data during routine refresh', async () => {
    const events: Array<{
      feature: string
      metadata: Record<string, unknown>
    }> = []
    let requestBody: Record<string, string> | undefined
    const state: OAuthRefreshStateDependencies = {
      getOAuthAccount: () => ({
        billingType: 'stripe',
        accountCreatedAt: '2025-01-01',
        subscriptionCreatedAt: '2025-02-01',
      }),
      getExistingTokens: () => ({
        subscriptionType: 'max',
        rateLimitTier: 'tier-2',
      }),
      updateOAuthAccount: () => {
        throw new Error('unexpected account update')
      },
    }

    const result = await refreshOAuthTokenWithState(
      'old-refresh-token',
      {},
      state,
      createRuntime(events, {
        requestTokenRefresh: async body => {
          requestBody = body
          return {
            status: 200,
            statusText: 'OK',
            data: successfulResponse(),
          }
        },
        fetchProfileInfo: async () => {
          throw new Error('unexpected profile fetch')
        },
      }),
    )

    expect(requestBody).toMatchObject({
      grant_type: 'refresh_token',
      refresh_token: 'old-refresh-token',
    })
    expect(requestBody?.scope).toContain('user:profile')
    expect(result).toMatchObject({
      accessToken: 'new-access-token',
      refreshToken: 'old-refresh-token',
      expiresAt: 4_600_000,
      scopes: ['user:profile', 'user:inference'],
      subscriptionType: 'max',
      rateLimitTier: 'tier-2',
    })
    expect(events).toEqual([
      { feature: 'tengu_oauth_token_refresh_success', metadata: {} },
    ])
  })

  test('persists fetched profile changes and token account metadata', async () => {
    const events: Array<{
      feature: string
      metadata: Record<string, unknown>
    }> = []
    let updates: Record<string, unknown> | undefined
    const result = await refreshOAuthTokenWithState(
      'old-refresh-token',
      { scopes: ['user:inference'] },
      {
        getOAuthAccount: () => ({}),
        getExistingTokens: () => null,
        updateOAuthAccount: next => {
          updates = next
        },
      },
      createRuntime(events, {
        requestTokenRefresh: async () => ({
          status: 200,
          statusText: 'OK',
          data: successfulResponse({
            refresh_token: 'rotated-refresh-token',
            account: { uuid: 'account-id', email_address: 'ada@example.test' },
            organization: { uuid: 'organization-id' },
          }),
        }),
        fetchProfileInfo: async () => ({
          subscriptionType: 'pro',
          displayName: 'Ada',
          rateLimitTier: 'tier-3',
          hasExtraUsageEnabled: true,
          billingType: 'stripe',
          accountCreatedAt: '2025-01-01',
          subscriptionCreatedAt: '2025-02-01',
          rawProfile: { profile: true },
        }),
      }),
    )

    expect(updates).toEqual({
      displayName: 'Ada',
      hasExtraUsageEnabled: true,
      billingType: 'stripe',
      accountCreatedAt: '2025-01-01',
      subscriptionCreatedAt: '2025-02-01',
    })
    expect(result).toMatchObject({
      refreshToken: 'rotated-refresh-token',
      subscriptionType: 'pro',
      rateLimitTier: 'tier-3',
      tokenAccount: {
        uuid: 'account-id',
        emailAddress: 'ada@example.test',
        organizationUuid: 'organization-id',
      },
    })
  })

  test('records response details and rethrows refresh failures', async () => {
    const failure = new Error('refresh failed')
    const events: Array<{
      feature: string
      metadata: Record<string, unknown>
    }> = []
    const state: OAuthRefreshStateDependencies = {
      getOAuthAccount: () => undefined,
      getExistingTokens: () => null,
      updateOAuthAccount: () => {},
    }

    await expect(
      refreshOAuthTokenWithState(
        'refresh-token',
        {},
        state,
        createRuntime(events, {
          requestTokenRefresh: async () => {
            throw failure
          },
          getErrorResponseBody: () => '{"reason":"revoked"}',
        }),
      ),
    ).rejects.toBe(failure)
    expect(events).toEqual([
      {
        feature: 'tengu_oauth_token_refresh_failure',
        metadata: {
          error: 'refresh failed',
          responseBody: '{"reason":"revoked"}',
        },
      },
    ])
  })
})
