import type Anthropic from '@anthropic-ai/sdk'
import { describe, expect, test } from 'bun:test'
import { requestQuotaStatusHeaders } from './quotaClient.js'

function createClient(headers: Headers): {
  client: Anthropic
  requests: unknown[]
  asResponseCalls: number[]
} {
  const requests: unknown[] = []
  const asResponseCalls: number[] = []
  const client = {
    beta: {
      messages: {
        create: (request: unknown) => {
          requests.push(request)
          return {
            asResponse: async () => {
              asResponseCalls.push(1)
              return { headers }
            },
          }
        },
      },
    },
  } as unknown as Anthropic
  return { client, requests, asResponseCalls }
}

describe('quota preflight infrastructure client', () => {
  test('sends the established one-token request and returns raw headers', async () => {
    const headers = new Headers({ 'x-quota': 'limited' })
    const harness = createClient(headers)
    const result = await requestQuotaStatusHeaders({
      client: harness.client,
      model: 'small-fast-model',
      betas: ['beta-one'],
      metadata: { user_id: 'user-id' },
    })

    expect(result).toBe(headers)
    expect(harness.requests).toEqual([
      {
        model: 'small-fast-model',
        max_tokens: 1,
        messages: [{ role: 'user', content: 'quota' }],
        metadata: { user_id: 'user-id' },
        betas: ['beta-one'],
      },
    ])
    expect(harness.asResponseCalls).toHaveLength(1)
  })

  test('omits the beta field when the model has no beta headers', async () => {
    const harness = createClient(new Headers())
    await requestQuotaStatusHeaders({
      client: harness.client,
      model: 'model',
      betas: [],
      metadata: { user_id: 'user-id' },
    })

    expect(harness.requests[0]).not.toHaveProperty('betas')
  })
})
