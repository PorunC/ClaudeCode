export const CLAUDE_AI_INFERENCE_SCOPE = 'user:inference' as const
export const OAUTH_EXPIRATION_BUFFER_MS = 5 * 60 * 1000

export function shouldUseClaudeAIAuth(
  scopes: readonly string[] | undefined,
): boolean {
  return Boolean(scopes?.includes(CLAUDE_AI_INFERENCE_SCOPE))
}

export function parseOAuthScopes(scopeString?: string): string[] {
  return scopeString?.split(' ').filter(Boolean) ?? []
}

export function isOAuthTokenExpiredAt(
  expiresAt: number | null | undefined,
  now: number,
): boolean {
  if (expiresAt == null) {
    return false
  }
  return now + OAUTH_EXPIRATION_BUFFER_MS >= expiresAt
}
