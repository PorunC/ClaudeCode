import type { QueryAuthStatusDependencies } from '../../application/auth/queryAuthStatus.js'
import {
  getAnthropicApiKeyWithSource,
  getAuthTokenSource,
  getOauthAccountInfo,
  getSubscriptionType,
  isUsing3PServices,
} from '../../utils/auth.js'
import { isRunningOnHomespace } from '../../utils/envUtils.js'
import { getAPIProvider } from '../../utils/model/providers.js'

export type AuthStatusSourceReaders = Omit<
  QueryAuthStatusDependencies,
  'loadDetailedAuthStatus'
>

/** Adapt existing authentication sources to the Application query ports. */
export const authStatusSourceReaders: AuthStatusSourceReaders = {
  getAuthTokenStatus: getAuthTokenSource,
  getAPIKeySource: () => getAnthropicApiKeyWithSource().source,
  hasAPIKeyEnvironmentVariable: () =>
    Boolean(process.env.ANTHROPIC_API_KEY) && !isRunningOnHomespace(),
  getOAuthAccount: () => getOauthAccountInfo() ?? undefined,
  getSubscriptionType,
  isUsingThirdPartyServices: isUsing3PServices,
  getAPIProvider,
}
