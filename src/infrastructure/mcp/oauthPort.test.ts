import { describe, expect, test } from 'bun:test'
import { buildRedirectUri } from './oauthPort.js'

describe('MCP OAuth redirect URI', () => {
  test('uses the loopback callback path and supplied port', () => {
    expect(buildRedirectUri(4567)).toBe('http://localhost:4567/callback')
  })

  test('uses the stable fallback port when no port is supplied', () => {
    expect(buildRedirectUri()).toBe('http://localhost:3118/callback')
  })
})
