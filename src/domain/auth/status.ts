export type AuthMethod =
  | 'none'
  | 'third_party'
  | 'claude.ai'
  | 'api_key_helper'
  | 'oauth_token'
  | 'api_key'

export type AuthStatusFacts = Readonly<{
  authTokenSource: string
  hasToken: boolean
  apiKeySource: string
  hasApiKeyEnvironmentVariable: boolean
  isUsingThirdPartyServices: boolean
}>

export type ResolvedAuthStatus = Readonly<{
  loggedIn: boolean
  authMethod: AuthMethod
  resolvedApiKeySource: string | null
}>

/** Resolve authentication state without reading credentials or environment. */
export function resolveAuthStatus(
  facts: AuthStatusFacts,
): ResolvedAuthStatus {
  const loggedIn =
    facts.hasToken ||
    facts.apiKeySource !== 'none' ||
    facts.hasApiKeyEnvironmentVariable ||
    facts.isUsingThirdPartyServices

  let authMethod: AuthMethod = 'none'
  if (facts.isUsingThirdPartyServices) {
    authMethod = 'third_party'
  } else if (facts.authTokenSource === 'claude.ai') {
    authMethod = 'claude.ai'
  } else if (facts.authTokenSource === 'apiKeyHelper') {
    authMethod = 'api_key_helper'
  } else if (facts.authTokenSource !== 'none') {
    authMethod = 'oauth_token'
  } else if (
    facts.apiKeySource === 'ANTHROPIC_API_KEY' ||
    facts.hasApiKeyEnvironmentVariable
  ) {
    authMethod = 'api_key'
  } else if (facts.apiKeySource === '/login managed key') {
    authMethod = 'claude.ai'
  }

  const resolvedApiKeySource =
    facts.apiKeySource !== 'none'
      ? facts.apiKeySource
      : facts.hasApiKeyEnvironmentVariable
        ? 'ANTHROPIC_API_KEY'
        : null

  return { loggedIn, authMethod, resolvedApiKeySource }
}
