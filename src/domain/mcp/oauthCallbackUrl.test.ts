import { describe, expect, test } from 'bun:test'
import { hasMcpOAuthCallbackResult } from './oauthCallbackUrl.js'

describe('MCP OAuth callback URL policy', () => {
  test('accepts code and provider-error query parameters even when empty', () => {
    expect(
      hasMcpOAuthCallbackResult('https://callback.test/?code=value'),
    ).toBe(true)
    expect(hasMcpOAuthCallbackResult('https://callback.test/?code=')).toBe(
      true,
    )
    expect(
      hasMcpOAuthCallbackResult('https://callback.test/?error=denied'),
    ).toBe(true)
  })

  test('rejects missing query results, fragments, relative URLs, and malformed input', () => {
    expect(hasMcpOAuthCallbackResult('https://callback.test/')).toBe(false)
    expect(
      hasMcpOAuthCallbackResult('https://callback.test/#code=value'),
    ).toBe(false)
    expect(hasMcpOAuthCallbackResult('/callback?code=value')).toBe(false)
    expect(hasMcpOAuthCallbackResult('not a url')).toBe(false)
  })

  test('keeps Application, CLI, SDK, runtime, and services out of Domain', async () => {
    const source = await Bun.file(
      new URL('./oauthCallbackUrl.ts', import.meta.url),
    ).text()

    expect(source).not.toContain('application/')
    expect(source).not.toContain('services/')
    expect(source).not.toContain('cli/')
    expect(source).not.toContain('@modelcontextprotocol/sdk')
    expect(source).not.toContain('Bun.')
    expect(source).not.toContain('process.')
  })
})
