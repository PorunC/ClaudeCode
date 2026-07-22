import { hasMcpOAuthCallbackResult } from '../../domain/mcp/oauthCallbackUrl.js'

export type McpOAuthCallbackControlOutcome =
  | { type: 'success' }
  | { type: 'no-active-flow'; serverName: string }
  | { type: 'invalid-callback-url' }
  | { type: 'authentication-failed'; error: unknown }

export type McpOAuthCallbackSession = {
  getCallbackSubmitter(
    serverName: string,
  ): ((callbackUrl: string) => void) | undefined
  markManualCallbackUsed(serverName: string): void
  getAuthPromise(serverName: string): Promise<void> | undefined
}

/** Submit and await a manual MCP OAuth callback through session-scoped ports. */
export async function submitMcpOAuthCallback(input: {
  serverName: string
  callbackUrl: string
  session: McpOAuthCallbackSession
}): Promise<McpOAuthCallbackControlOutcome> {
  const submit = input.session.getCallbackSubmitter(input.serverName)
  if (!submit) {
    return { type: 'no-active-flow', serverName: input.serverName }
  }
  if (!hasMcpOAuthCallbackResult(input.callbackUrl)) {
    return { type: 'invalid-callback-url' }
  }

  input.session.markManualCallbackUsed(input.serverName)
  submit(input.callbackUrl)

  const authPromise = input.session.getAuthPromise(input.serverName)
  if (!authPromise) return { type: 'success' }

  try {
    await authPromise
    return { type: 'success' }
  } catch (error) {
    return { type: 'authentication-failed', error }
  }
}
