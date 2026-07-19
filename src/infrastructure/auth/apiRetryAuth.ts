import {
  clearApiKeyHelperCache,
  clearAwsCredentialsCache,
  clearGcpCredentialsCache,
  getClaudeAIOAuthTokens,
  handleOAuth401Error,
  isClaudeAISubscriber,
  isEnterpriseSubscriber,
} from '../../utils/auth.js'

export async function refreshApiOAuthTokenAfterFailure(): Promise<void> {
  const failedAccessToken = getClaudeAIOAuthTokens()?.accessToken
  if (failedAccessToken) {
    await handleOAuth401Error(failedAccessToken)
  }
}

export function clearApiKeyRetryCache(): void {
  clearApiKeyHelperCache()
}

export function clearAwsRetryCredentials(): void {
  clearAwsCredentialsCache()
}

export function clearGcpRetryCredentials(): void {
  clearGcpCredentialsCache()
}

export function isClaudeAiRetrySubscriber(): boolean {
  return isClaudeAISubscriber()
}

export function isEnterpriseRetrySubscriber(): boolean {
  return isEnterpriseSubscriber()
}
