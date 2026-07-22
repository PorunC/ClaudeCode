import { describe, expect, test } from 'bun:test'
import { formatMcpOAuthCallbackError } from './oauthCallbackOutcome.js'

describe('MCP OAuth callback Presentation outcome', () => {
  test('preserves no-flow and invalid-URL control messages', () => {
    expect(
      formatMcpOAuthCallbackError({
        type: 'no-active-flow',
        serverName: 'server',
      }),
    ).toBe('No active OAuth flow for server: server')
    expect(
      formatMcpOAuthCallbackError({ type: 'invalid-callback-url' }),
    ).toBe(
      'Invalid callback URL: missing authorization code. Please paste the full redirect URL including the code parameter.',
    )
  })

  test('preserves Error messages and the non-Error fallback', () => {
    expect(
      formatMcpOAuthCallbackError({
        type: 'authentication-failed',
        error: new Error('token exchange failed'),
      }),
    ).toBe('token exchange failed')
    expect(
      formatMcpOAuthCallbackError({
        type: 'authentication-failed',
        error: new Error(''),
      }),
    ).toBe('')
    expect(
      formatMcpOAuthCallbackError({
        type: 'authentication-failed',
        error: 'failure',
      }),
    ).toBe('OAuth authentication failed')
  })

  test('depends only on the Application outcome contract', async () => {
    const source = await Bun.file(
      new URL('./oauthCallbackOutcome.ts', import.meta.url),
    ).text()

    expect(source).toContain('../../application/mcp/submitOAuthCallback.js')
    expect(source).not.toContain('services/')
    expect(source).not.toContain('cli/')
    expect(source).not.toContain('@modelcontextprotocol/sdk')
    expect(source).not.toContain('Bun.')
    expect(source).not.toContain('process.')
  })
})
