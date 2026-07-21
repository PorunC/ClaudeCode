import { describe, expect, test } from 'bun:test'
import {
  formatAccountStatusProperties,
  formatAPIProviderStatusProperties,
} from './authStatusProperties.js'

describe('auth status property presentation', () => {
  test('formats account properties in the established order', () => {
    const account = {
      subscription: 'Pro',
      tokenSource: 'CLAUDE_CODE_OAUTH_TOKEN',
      apiKeySource: 'ANTHROPIC_API_KEY',
      organization: 'Example Org',
      email: 'dev@example.com',
    }

    expect(formatAccountStatusProperties(account, false)).toEqual([
      { label: 'Login method', value: 'Pro Account' },
      { label: 'Auth token', value: 'CLAUDE_CODE_OAUTH_TOKEN' },
      { label: 'API key', value: 'ANTHROPIC_API_KEY' },
      { label: 'Organization', value: 'Example Org' },
      { label: 'Email', value: 'dev@example.com' },
    ])
    expect(formatAccountStatusProperties(account, true)).toEqual([
      { label: 'Login method', value: 'Pro Account' },
      { label: 'Auth token', value: 'CLAUDE_CODE_OAUTH_TOKEN' },
      { label: 'API key', value: 'ANTHROPIC_API_KEY' },
    ])
    expect(formatAccountStatusProperties(undefined, false)).toEqual([])
  })

  test('formats first-party and common transport details', () => {
    expect(
      formatAPIProviderStatusProperties({
        apiProvider: 'firstParty',
        anthropicBaseUrl: 'https://api.example.test',
        proxyUrl: 'https://proxy.example.test',
        additionalCACertificates: '/certs/ca.pem',
        mtlsClientCertificate: '/certs/client.pem',
        mtlsClientKey: '/certs/client.key',
      }),
    ).toEqual([
      {
        label: 'Anthropic base URL',
        value: 'https://api.example.test',
      },
      { label: 'Proxy', value: 'https://proxy.example.test' },
      { label: 'Additional CA cert(s)', value: '/certs/ca.pem' },
      { label: 'mTLS client cert', value: '/certs/client.pem' },
      { label: 'mTLS client key', value: '/certs/client.key' },
    ])
  })

  test('formats Bedrock details and skipped authentication', () => {
    expect(
      formatAPIProviderStatusProperties({
        apiProvider: 'bedrock',
        bedrockBaseUrl: 'https://bedrock.example.test',
        awsRegion: 'us-east-1',
        isBedrockAuthSkipped: true,
      }),
    ).toEqual([
      { label: 'API provider', value: 'AWS Bedrock' },
      {
        label: 'Bedrock base URL',
        value: 'https://bedrock.example.test',
      },
      { label: 'AWS region', value: 'us-east-1' },
      { value: 'AWS auth skipped' },
    ])
  })

  test('formats Vertex details and skipped authentication', () => {
    expect(
      formatAPIProviderStatusProperties({
        apiProvider: 'vertex',
        vertexBaseUrl: 'https://vertex.example.test',
        gcpProject: 'example-project',
        defaultVertexRegion: 'us-central1',
        isVertexAuthSkipped: true,
      }),
    ).toEqual([
      { label: 'API provider', value: 'Google Vertex AI' },
      {
        label: 'Vertex base URL',
        value: 'https://vertex.example.test',
      },
      { label: 'GCP project', value: 'example-project' },
      { label: 'Default region', value: 'us-central1' },
      { value: 'GCP auth skipped' },
    ])
  })

  test('formats Foundry details and skipped authentication', () => {
    expect(
      formatAPIProviderStatusProperties({
        apiProvider: 'foundry',
        foundryBaseUrl: 'https://foundry.example.test',
        foundryResource: 'example-resource',
        isFoundryAuthSkipped: true,
      }),
    ).toEqual([
      { label: 'API provider', value: 'Microsoft Foundry' },
      {
        label: 'Microsoft Foundry base URL',
        value: 'https://foundry.example.test',
      },
      {
        label: 'Microsoft Foundry resource',
        value: 'example-resource',
      },
      { value: 'Microsoft Foundry auth skipped' },
    ])
  })

  test('does not own environment or infrastructure reads', async () => {
    const source = await Bun.file(
      new URL('./authStatusProperties.ts', import.meta.url),
    ).text()

    expect(source).not.toContain('process.')
    expect(source).not.toContain('/utils/')
    expect(source).not.toContain('/infrastructure/')
    expect(source).not.toContain('/bootstrap/')
  })
})
