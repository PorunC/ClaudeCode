/** Check whether an OAuth callback URL carries a code or provider error. */
export function hasMcpOAuthCallbackResult(callbackUrl: string): boolean {
  try {
    const parsed = new URL(callbackUrl)
    return (
      parsed.searchParams.has('code') || parsed.searchParams.has('error')
    )
  } catch {
    return false
  }
}
