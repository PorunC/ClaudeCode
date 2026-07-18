import { describe, expect, test } from 'bun:test'
import {
  type OAuthProfileClientDependencies,
  getOauthProfileFromOauthToken,
} from './oauthProfileClient.js'

describe('OAuth profile infrastructure client', () => {
  test('requests the profile with the established bearer headers and timeout', async () => {
    const profile = { account: { uuid: 'account-id' } }
    let request:
      | {
          url: string
          options: Parameters<OAuthProfileClientDependencies['get']>[1]
        }
      | undefined

    const result = await getOauthProfileFromOauthToken('access-token', {
      getBaseApiUrl: () => 'https://api.example.test',
      get: async (url, options) => {
        request = { url, options }
        return { data: profile }
      },
      reportError: () => {
        throw new Error('unexpected error')
      },
    })

    expect(result).toBe(profile)
    expect(request).toEqual({
      url: 'https://api.example.test/api/oauth/profile',
      options: {
        headers: {
          Authorization: 'Bearer access-token',
          'Content-Type': 'application/json',
        },
        timeout: 10000,
      },
    })
  })

  test('reports request failures and preserves the undefined fallback', async () => {
    const failure = new Error('network failed')
    let reported: Error | undefined

    const result = await getOauthProfileFromOauthToken('access-token', {
      getBaseApiUrl: () => 'https://api.example.test',
      get: async () => {
        throw failure
      },
      reportError: error => {
        reported = error
      },
    })

    expect(result).toBeUndefined()
    expect(reported).toBe(failure)
  })
})
