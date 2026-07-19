import { describe, expect, test } from 'bun:test'
import {
  requestFirstTokenDate,
  type FirstTokenDateClientDependencies,
} from './firstTokenDateClient.js'

describe('first-token-date infrastructure client', () => {
  test('uses the established endpoint, merged headers, and timeout', async () => {
    let captured:
      | {
          url: string
          options: Parameters<FirstTokenDateClientDependencies['get']>[1]
        }
      | undefined

    const result = await requestFirstTokenDate(
      {
        baseApiUrl: 'https://api.example.test',
        authHeaders: {
          Authorization: 'Bearer token',
          'User-Agent': 'overridden-agent',
        },
        userAgent: 'claude-code-agent',
      },
      {
        async get(url, options) {
          captured = { url, options }
          return { data: { first_token_date: '2025-01-02' } }
        },
      },
    )

    expect(result).toBe('2025-01-02')
    expect(captured).toEqual({
      url: 'https://api.example.test/api/organization/claude_code_first_token_date',
      options: {
        headers: {
          Authorization: 'Bearer token',
          'User-Agent': 'claude-code-agent',
        },
        timeout: 10000,
      },
    })
  })

  test('normalizes missing or null response values to null', async () => {
    const request = {
      baseApiUrl: 'https://api.example.test',
      authHeaders: {},
      userAgent: 'agent',
    }

    expect(
      await requestFirstTokenDate(request, {
        get: async () => ({ data: {} }),
      }),
    ).toBeNull()
    expect(
      await requestFirstTokenDate(request, {
        get: async () => ({ data: null }),
      }),
    ).toBeNull()
  })

  test('preserves non-string response values for domain validation', async () => {
    expect(
      await requestFirstTokenDate(
        {
          baseApiUrl: 'https://api.example.test',
          authHeaders: {},
          userAgent: 'agent',
        },
        {
          get: async () => ({ data: { first_token_date: 0 } }),
        },
      ),
    ).toBe(0)
  })
})
