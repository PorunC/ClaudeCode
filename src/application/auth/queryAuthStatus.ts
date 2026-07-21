import type { APIProviderStatus } from '../status/authStatus.js'
import type {
  AuthStatusSnapshot,
  LoadAuthStatus,
} from '../status/loadAuthStatus.js'
import {
  resolveAuthStatus,
  type ResolvedAuthStatus,
} from '../../domain/auth/status.js'

export type AuthStatusCommandOptions = Readonly<{
  json?: boolean
  text?: boolean
}>

export type OAuthAccountStatus = Readonly<{
  emailAddress?: string
  organizationUuid?: string
  organizationName?: string
}>

export type AuthStatusSummary = ResolvedAuthStatus &
  Readonly<{
    apiProvider: APIProviderStatus['apiProvider']
    hasApiKeyEnvironmentVariable: boolean
    oauthAccount: OAuthAccountStatus | undefined
    subscriptionType: string | null
  }>

export type AuthStatusCommandResult =
  | Readonly<{
      format: 'text'
      summary: AuthStatusSummary
      detailedStatus: AuthStatusSnapshot
      exitCode: 0 | 1
    }>
  | Readonly<{
      format: 'json'
      summary: AuthStatusSummary
      exitCode: 0 | 1
    }>

export type QueryAuthStatusDependencies = Readonly<{
  getAuthTokenStatus(): Readonly<{ source: string; hasToken: boolean }>
  getAPIKeySource(): string
  hasAPIKeyEnvironmentVariable(): boolean
  getOAuthAccount(): OAuthAccountStatus | undefined
  getSubscriptionType(): string | null
  isUsingThirdPartyServices(): boolean
  getAPIProvider(): APIProviderStatus['apiProvider']
  loadDetailedAuthStatus: LoadAuthStatus
}>

export type QueryAuthStatus = (
  options: AuthStatusCommandOptions,
) => AuthStatusCommandResult

/** Query authentication state while leaving formatting and process control outside Application. */
export function createQueryAuthStatusUseCase(
  dependencies: QueryAuthStatusDependencies,
): QueryAuthStatus {
  return function queryAuthStatus(options) {
    const { source: authTokenSource, hasToken } =
      dependencies.getAuthTokenStatus()
    const apiKeySource = dependencies.getAPIKeySource()
    const hasApiKeyEnvironmentVariable =
      dependencies.hasAPIKeyEnvironmentVariable()
    const oauthAccount = dependencies.getOAuthAccount()
    const subscriptionType = dependencies.getSubscriptionType()
    const isUsingThirdPartyServices =
      dependencies.isUsingThirdPartyServices()
    const resolved = resolveAuthStatus({
      authTokenSource,
      hasToken,
      apiKeySource,
      hasApiKeyEnvironmentVariable,
      isUsingThirdPartyServices,
    })
    const exitCode = resolved.loggedIn ? 0 : 1

    if (options.text) {
      const detailedStatus = dependencies.loadDetailedAuthStatus()
      return {
        format: 'text',
        summary: {
          ...resolved,
          apiProvider: detailedStatus.apiProvider.apiProvider,
          hasApiKeyEnvironmentVariable,
          oauthAccount,
          subscriptionType,
        },
        detailedStatus,
        exitCode,
      }
    }

    return {
      format: 'json',
      summary: {
        ...resolved,
        apiProvider: dependencies.getAPIProvider(),
        hasApiKeyEnvironmentVariable,
        oauthAccount,
        subscriptionType,
      },
      exitCode,
    }
  }
}
