import { describe, expect, test } from 'bun:test'
import {
  createAuthStatusReaders,
  type AuthStatusReaderDependencies,
} from './authStatus.js'

function createDependencies(
  events: string[] = [],
  environment: Record<string, string | undefined> = {},
  overrides: Partial<AuthStatusReaderDependencies> = {},
): AuthStatusReaderDependencies {
  return {
    getAccountInformation: () => {
      events.push('account')
      return undefined
    },
    getAPIProvider: () => {
      events.push('provider')
      return 'firstParty'
    },
    getAWSRegion: () => {
      events.push('aws-region')
      return 'us-east-1'
    },
    getDefaultVertexRegion: () => {
      events.push('vertex-region')
      return 'us-central1'
    },
    getProxyUrl: () => {
      events.push('proxy')
      return environment.PROXY_URL
    },
    getMTLSConfig: () => {
      events.push('mtls')
      return undefined
    },
    isEnvTruthy: value => {
      events.push(`truthy:${value ?? ''}`)
      return value === 'true'
    },
    readEnvironment: name => {
      events.push(`env:${name}`)
      return environment[name]
    },
    ...overrides,
  }
}

describe('auth status infrastructure readers', () => {
  test('reads account information before the live demo switch', () => {
    const events: string[] = []
    const accountInfo = {
      subscription: 'Pro',
      organization: 'Example Org',
    }
    const readers = createAuthStatusReaders(
      createDependencies(events, { IS_DEMO: '0' }, {
        getAccountInformation: () => {
          events.push('account')
          return accountInfo
        },
      }),
    )

    expect(readers.loadAccountStatus()).toEqual({
      accountInfo,
      isDemo: true,
    })
    expect(events).toEqual(['account', 'env:IS_DEMO'])
  })

  test('reads only first-party provider details before common transport state', () => {
    const events: string[] = []
    const readers = createAuthStatusReaders(
      createDependencies(events, {
        ANTHROPIC_BASE_URL: 'https://api.example.test',
        PROXY_URL: 'https://proxy.example.test',
        NODE_EXTRA_CA_CERTS: '/certs/ca.pem',
      }),
    )

    expect(readers.loadAPIProviderStatus()).toEqual({
      apiProvider: 'firstParty',
      anthropicBaseUrl: 'https://api.example.test',
      proxyUrl: 'https://proxy.example.test',
      additionalCACertificates: '/certs/ca.pem',
      mtlsClientCertificate: undefined,
      mtlsClientKey: undefined,
    })
    expect(events).toEqual([
      'provider',
      'env:ANTHROPIC_BASE_URL',
      'proxy',
      'mtls',
      'env:NODE_EXTRA_CA_CERTS',
    ])
  })

  test('preserves Bedrock and mTLS read order', () => {
    const events: string[] = []
    const readers = createAuthStatusReaders(
      createDependencies(
        events,
        {
          BEDROCK_BASE_URL: 'https://bedrock.example.test',
          CLAUDE_CODE_SKIP_BEDROCK_AUTH: 'true',
          NODE_EXTRA_CA_CERTS: '/certs/ca.pem',
          CLAUDE_CODE_CLIENT_CERT: '/certs/client.pem',
          CLAUDE_CODE_CLIENT_KEY: '/certs/client.key',
        },
        {
          getAPIProvider: () => {
            events.push('provider')
            return 'bedrock'
          },
          getMTLSConfig: () => {
            events.push('mtls')
            return { cert: 'certificate', key: 'key' }
          },
        },
      ),
    )

    expect(readers.loadAPIProviderStatus()).toEqual({
      apiProvider: 'bedrock',
      bedrockBaseUrl: 'https://bedrock.example.test',
      awsRegion: 'us-east-1',
      isBedrockAuthSkipped: true,
      proxyUrl: undefined,
      additionalCACertificates: '/certs/ca.pem',
      mtlsClientCertificate: '/certs/client.pem',
      mtlsClientKey: '/certs/client.key',
    })
    expect(events).toEqual([
      'provider',
      'env:BEDROCK_BASE_URL',
      'aws-region',
      'env:CLAUDE_CODE_SKIP_BEDROCK_AUTH',
      'truthy:true',
      'proxy',
      'mtls',
      'env:NODE_EXTRA_CA_CERTS',
      'env:CLAUDE_CODE_CLIENT_CERT',
      'env:CLAUDE_CODE_CLIENT_KEY',
    ])
  })

  test('reads Vertex provider facts without touching other providers', () => {
    const events: string[] = []
    const readers = createAuthStatusReaders(
      createDependencies(
        events,
        {
          VERTEX_BASE_URL: 'https://vertex.example.test',
          ANTHROPIC_VERTEX_PROJECT_ID: 'example-project',
          CLAUDE_CODE_SKIP_VERTEX_AUTH: 'true',
        },
        {
          getAPIProvider: () => {
            events.push('provider')
            return 'vertex'
          },
        },
      ),
    )

    expect(readers.loadAPIProviderStatus()).toMatchObject({
      apiProvider: 'vertex',
      vertexBaseUrl: 'https://vertex.example.test',
      gcpProject: 'example-project',
      defaultVertexRegion: 'us-central1',
      isVertexAuthSkipped: true,
    })
    expect(events.slice(0, 6)).toEqual([
      'provider',
      'env:VERTEX_BASE_URL',
      'env:ANTHROPIC_VERTEX_PROJECT_ID',
      'vertex-region',
      'env:CLAUDE_CODE_SKIP_VERTEX_AUTH',
      'truthy:true',
    ])
  })

  test('reads Foundry provider facts without region lookup', () => {
    const events: string[] = []
    const readers = createAuthStatusReaders(
      createDependencies(
        events,
        {
          ANTHROPIC_FOUNDRY_BASE_URL: 'https://foundry.example.test',
          ANTHROPIC_FOUNDRY_RESOURCE: 'example-resource',
          CLAUDE_CODE_SKIP_FOUNDRY_AUTH: 'true',
        },
        {
          getAPIProvider: () => {
            events.push('provider')
            return 'foundry'
          },
        },
      ),
    )

    expect(readers.loadAPIProviderStatus()).toMatchObject({
      apiProvider: 'foundry',
      foundryBaseUrl: 'https://foundry.example.test',
      foundryResource: 'example-resource',
      isFoundryAuthSkipped: true,
    })
    expect(events).not.toContain('aws-region')
    expect(events).not.toContain('vertex-region')
  })
})
