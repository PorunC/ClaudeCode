import axios from 'axios'
import {
  type AnalyticsMetadata_I_VERIFIED_THIS_IS_NOT_CODE_OR_FILEPATHS,
  logEvent,
} from '../../services/analytics/index.js'
import {
  CLAUDE_AI_OAUTH_SCOPES,
  getOauthConfig,
} from '../../constants/oauth.js'
import { parseOAuthScopes } from '../../domain/auth/oauth.js'
import type {
  BillingType,
  OAuthProfileResponse,
  OAuthTokenExchangeResponse,
  OAuthTokens,
  RateLimitTier,
  SubscriptionType,
} from '../../services/oauth/types.js'
import { getOauthProfileFromOauthToken } from './oauthProfileClient.js'

export type OAuthAccountSnapshot = {
  billingType?: BillingType | null
  accountCreatedAt?: string
  subscriptionCreatedAt?: string
}

export type OAuthAccountUpdates = {
  displayName?: string
  hasExtraUsageEnabled?: boolean
  billingType?: BillingType
  accountCreatedAt?: string
  subscriptionCreatedAt?: string
}

export type OAuthRefreshStateDependencies = {
  getOAuthAccount(): OAuthAccountSnapshot | undefined
  getExistingTokens(): OAuthTokens | null
  updateOAuthAccount(updates: OAuthAccountUpdates): void
}

export type OAuthProfileInfo = {
  subscriptionType: SubscriptionType | null
  displayName?: string
  rateLimitTier: RateLimitTier | null
  hasExtraUsageEnabled: boolean | null
  billingType: BillingType | null
  accountCreatedAt?: string
  subscriptionCreatedAt?: string
  rawProfile?: OAuthProfileResponse
}

type OAuthRefreshResponse = {
  access_token: string
  refresh_token?: string
  expires_in: number
  scope?: string
  account?: { uuid: string; email_address: string }
  organization?: { uuid?: string }
}

type TokenRefreshResponse = {
  status: number
  statusText: string
  data: OAuthTokenExchangeResponse
}

export type OAuthRefreshRuntimeDependencies = {
  requestTokenRefresh(
    body: Record<string, string>,
  ): Promise<TokenRefreshResponse>
  fetchProfileInfo(accessToken: string): Promise<OAuthProfileInfo>
  now(): number
  recordEvent(feature: string, metadata: Record<string, unknown>): void
  getErrorResponseBody(error: unknown): string | undefined
}

export type OAuthProfileInfoDependencies = {
  fetchProfile(accessToken: string): Promise<OAuthProfileResponse | undefined>
  recordSuccess(): void
}

const defaultProfileInfoDependencies: OAuthProfileInfoDependencies = {
  fetchProfile: getOauthProfileFromOauthToken,
  recordSuccess: () => logEvent('tengu_oauth_profile_fetch_success', {}),
}

export async function fetchProfileInfo(
  accessToken: string,
  dependencies: OAuthProfileInfoDependencies = defaultProfileInfoDependencies,
): Promise<OAuthProfileInfo> {
  const rawProfile = await dependencies.fetchProfile(accessToken)
  const profile = rawProfile as
    | {
        organization?: {
          organization_type?: string
          rate_limit_tier?: RateLimitTier
          has_extra_usage_enabled?: boolean
          billing_type?: BillingType
          subscription_created_at?: string
        }
        account?: { display_name?: string; created_at?: string }
      }
    | undefined

  let subscriptionType: SubscriptionType | null = null
  switch (profile?.organization?.organization_type) {
    case 'claude_max':
      subscriptionType = 'max'
      break
    case 'claude_pro':
      subscriptionType = 'pro'
      break
    case 'claude_enterprise':
      subscriptionType = 'enterprise'
      break
    case 'claude_team':
      subscriptionType = 'team'
      break
  }

  const result: OAuthProfileInfo = {
    subscriptionType,
    rateLimitTier: profile?.organization?.rate_limit_tier ?? null,
    hasExtraUsageEnabled:
      profile?.organization?.has_extra_usage_enabled ?? null,
    billingType: profile?.organization?.billing_type ?? null,
    rawProfile,
  }
  if (profile?.account?.display_name) {
    result.displayName = profile.account.display_name
  }
  if (profile?.account?.created_at) {
    result.accountCreatedAt = profile.account.created_at
  }
  if (profile?.organization?.subscription_created_at) {
    result.subscriptionCreatedAt =
      profile.organization.subscription_created_at
  }

  dependencies.recordSuccess()
  return result
}

const defaultRuntimeDependencies: OAuthRefreshRuntimeDependencies = {
  requestTokenRefresh: body =>
    axios.post(getOauthConfig().TOKEN_URL, body, {
      headers: { 'Content-Type': 'application/json' },
      timeout: 15000,
    }),
  fetchProfileInfo,
  now: Date.now,
  recordEvent: (feature, metadata) =>
    logEvent(
      feature,
      metadata as Record<
        string,
        AnalyticsMetadata_I_VERIFIED_THIS_IS_NOT_CODE_OR_FILEPATHS
      >,
    ),
  getErrorResponseBody: error =>
    axios.isAxiosError(error) && error.response?.data
      ? JSON.stringify(error.response.data)
      : undefined,
}

export async function refreshOAuthTokenWithState(
  refreshToken: string,
  { scopes: requestedScopes }: { scopes?: string[] } = {},
  state: OAuthRefreshStateDependencies,
  runtime: OAuthRefreshRuntimeDependencies = defaultRuntimeDependencies,
): Promise<OAuthTokens> {
  const requestBody = {
    grant_type: 'refresh_token',
    refresh_token: refreshToken,
    client_id: getOauthConfig().CLIENT_ID,
    scope: (requestedScopes?.length
      ? requestedScopes
      : CLAUDE_AI_OAUTH_SCOPES
    ).join(' '),
  }

  try {
    const response = await runtime.requestTokenRefresh(requestBody)
    if (response.status !== 200) {
      throw new Error(`Token refresh failed: ${response.statusText}`)
    }

    const data = response.data as OAuthRefreshResponse
    const accessToken = data.access_token
    const newRefreshToken = data.refresh_token ?? refreshToken
    const expiresAt = runtime.now() + data.expires_in * 1000
    const scopes = parseOAuthScopes(data.scope)
    runtime.recordEvent('tengu_oauth_token_refresh_success', {})

    const account = state.getOAuthAccount()
    const existing = state.getExistingTokens()
    const haveProfileAlready =
      account?.billingType !== undefined &&
      account?.accountCreatedAt !== undefined &&
      account?.subscriptionCreatedAt !== undefined &&
      existing?.subscriptionType != null &&
      existing?.rateLimitTier != null
    const profileInfo = haveProfileAlready
      ? null
      : await runtime.fetchProfileInfo(accessToken)

    if (profileInfo && account) {
      const updates: OAuthAccountUpdates = {}
      if (profileInfo.displayName !== undefined) {
        updates.displayName = profileInfo.displayName
      }
      if (typeof profileInfo.hasExtraUsageEnabled === 'boolean') {
        updates.hasExtraUsageEnabled = profileInfo.hasExtraUsageEnabled
      }
      if (profileInfo.billingType !== null) {
        updates.billingType = profileInfo.billingType
      }
      if (profileInfo.accountCreatedAt !== undefined) {
        updates.accountCreatedAt = profileInfo.accountCreatedAt
      }
      if (profileInfo.subscriptionCreatedAt !== undefined) {
        updates.subscriptionCreatedAt = profileInfo.subscriptionCreatedAt
      }
      if (Object.keys(updates).length > 0) {
        state.updateOAuthAccount(updates)
      }
    }

    return {
      accessToken,
      refreshToken: newRefreshToken,
      expiresAt,
      scopes,
      subscriptionType:
        profileInfo?.subscriptionType ?? existing?.subscriptionType ?? null,
      rateLimitTier:
        profileInfo?.rateLimitTier ?? existing?.rateLimitTier ?? null,
      profile: profileInfo?.rawProfile,
      tokenAccount: data.account
        ? {
            uuid: data.account.uuid,
            emailAddress: data.account.email_address,
            organizationUuid: data.organization?.uuid,
          }
        : undefined,
    }
  } catch (error) {
    const responseBody = runtime.getErrorResponseBody(error)
    runtime.recordEvent('tengu_oauth_token_refresh_failure', {
      error: (error as Error).message,
      ...(responseBody && { responseBody }),
    })
    throw error
  }
}
