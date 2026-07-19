import { describe, expect, test } from 'bun:test'
import { detectApiGateway } from './apiGatewayDetection.js'

describe('API gateway detection adapter', () => {
  test('detects every header fingerprint case-insensitively', () => {
    const cases = [
      ['x-litellm-model-id', 'litellm'],
      ['helicone-cache-enabled', 'helicone'],
      ['x-portkey-trace-id', 'portkey'],
      ['cf-aig-id', 'cloudflare-ai-gateway'],
      ['x-kong-proxy-latency', 'kong'],
      ['x-bt-cached', 'braintrust'],
    ] as const

    for (const [header, gateway] of cases) {
      expect(
        detectApiGateway({ headers: new Headers({ [header]: 'value' }) }),
      ).toBe(gateway)
    }
  })

  test('detects Databricks hosts and ignores malformed or ordinary URLs', () => {
    expect(
      detectApiGateway({
        baseUrl: 'https://workspace.cloud.databricks.com/api',
      }),
    ).toBe('databricks')
    expect(detectApiGateway({ baseUrl: 'not a url' })).toBeUndefined()
    expect(
      detectApiGateway({ baseUrl: 'https://api.anthropic.com' }),
    ).toBeUndefined()
  })
})
