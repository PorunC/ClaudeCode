import type { McpOAuthCallbackControlOutcome } from '../../application/mcp/submitOAuthCallback.js'

/** Format an OAuth callback failure for the SDK control response. */
export function formatMcpOAuthCallbackError(
  outcome: Exclude<McpOAuthCallbackControlOutcome, { type: 'success' }>,
): string {
  switch (outcome.type) {
    case 'no-active-flow':
      return `No active OAuth flow for server: ${outcome.serverName}`
    case 'invalid-callback-url':
      return 'Invalid callback URL: missing authorization code. Please paste the full redirect URL including the code parameter.'
    case 'authentication-failed':
      return outcome.error instanceof Error
        ? outcome.error.message
        : 'OAuth authentication failed'
  }
}
