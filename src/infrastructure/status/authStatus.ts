import type {
  AccountStatusInfo,
  LoadAccountStatus,
  LoadAPIProviderStatus,
} from '../../application/status/authStatus.js'
import { getAccountInformation } from '../../utils/auth.js'
import {
  getAWSRegion,
  getDefaultVertexRegion,
  isEnvTruthy,
} from '../../utils/envUtils.js'
import { getAPIProvider } from '../../utils/model/providers.js'
import { getMTLSConfig } from '../../utils/mtls.js'
import { getProxyUrl } from '../../utils/proxy.js'

export type StatusEnvironmentVariable =
  | 'IS_DEMO'
  | 'ANTHROPIC_BASE_URL'
  | 'BEDROCK_BASE_URL'
  | 'CLAUDE_CODE_SKIP_BEDROCK_AUTH'
  | 'VERTEX_BASE_URL'
  | 'ANTHROPIC_VERTEX_PROJECT_ID'
  | 'CLAUDE_CODE_SKIP_VERTEX_AUTH'
  | 'ANTHROPIC_FOUNDRY_BASE_URL'
  | 'ANTHROPIC_FOUNDRY_RESOURCE'
  | 'CLAUDE_CODE_SKIP_FOUNDRY_AUTH'
  | 'NODE_EXTRA_CA_CERTS'
  | 'CLAUDE_CODE_CLIENT_CERT'
  | 'CLAUDE_CODE_CLIENT_KEY'

type APIProvider = ReturnType<typeof getAPIProvider>

export type AuthStatusReaderDependencies = Readonly<{
  getAccountInformation(): AccountStatusInfo | undefined
  getAPIProvider(): APIProvider
  getAWSRegion(): string
  getDefaultVertexRegion(): string
  getProxyUrl(): string | undefined
  getMTLSConfig(): Readonly<{ cert?: string; key?: string }> | undefined
  isEnvTruthy(value: string | undefined): boolean
  readEnvironment(name: StatusEnvironmentVariable): string | undefined
}>

export type AuthStatusReaders = Readonly<{
  loadAccountStatus: LoadAccountStatus
  loadAPIProviderStatus: LoadAPIProviderStatus
}>

/** Read authentication status facts without owning their presentation. */
export function createAuthStatusReaders(
  dependencies: AuthStatusReaderDependencies,
): AuthStatusReaders {
  return {
    loadAccountStatus() {
      const accountInfo = dependencies.getAccountInformation()
      const isDemo = Boolean(dependencies.readEnvironment('IS_DEMO'))
      return { accountInfo, isDemo }
    },

    loadAPIProviderStatus() {
      const apiProvider = dependencies.getAPIProvider()
      let providerStatus: ReturnType<LoadAPIProviderStatus> = {
        apiProvider,
      }

      if (apiProvider === 'firstParty') {
        providerStatus = {
          ...providerStatus,
          anthropicBaseUrl: dependencies.readEnvironment(
            'ANTHROPIC_BASE_URL',
          ),
        }
      } else if (apiProvider === 'bedrock') {
        providerStatus = {
          ...providerStatus,
          bedrockBaseUrl: dependencies.readEnvironment('BEDROCK_BASE_URL'),
          awsRegion: dependencies.getAWSRegion(),
          isBedrockAuthSkipped: dependencies.isEnvTruthy(
            dependencies.readEnvironment(
              'CLAUDE_CODE_SKIP_BEDROCK_AUTH',
            ),
          ),
        }
      } else if (apiProvider === 'vertex') {
        providerStatus = {
          ...providerStatus,
          vertexBaseUrl: dependencies.readEnvironment('VERTEX_BASE_URL'),
          gcpProject: dependencies.readEnvironment(
            'ANTHROPIC_VERTEX_PROJECT_ID',
          ),
          defaultVertexRegion: dependencies.getDefaultVertexRegion(),
          isVertexAuthSkipped: dependencies.isEnvTruthy(
            dependencies.readEnvironment(
              'CLAUDE_CODE_SKIP_VERTEX_AUTH',
            ),
          ),
        }
      } else {
        providerStatus = {
          ...providerStatus,
          foundryBaseUrl: dependencies.readEnvironment(
            'ANTHROPIC_FOUNDRY_BASE_URL',
          ),
          foundryResource: dependencies.readEnvironment(
            'ANTHROPIC_FOUNDRY_RESOURCE',
          ),
          isFoundryAuthSkipped: dependencies.isEnvTruthy(
            dependencies.readEnvironment(
              'CLAUDE_CODE_SKIP_FOUNDRY_AUTH',
            ),
          ),
        }
      }

      const proxyUrl = dependencies.getProxyUrl()
      const mtlsConfig = dependencies.getMTLSConfig()
      return {
        ...providerStatus,
        proxyUrl,
        additionalCACertificates: dependencies.readEnvironment(
          'NODE_EXTRA_CA_CERTS',
        ),
        mtlsClientCertificate: mtlsConfig?.cert
          ? dependencies.readEnvironment('CLAUDE_CODE_CLIENT_CERT')
          : undefined,
        mtlsClientKey: mtlsConfig?.key
          ? dependencies.readEnvironment('CLAUDE_CODE_CLIENT_KEY')
          : undefined,
      }
    },
  }
}

const authStatusReaders = createAuthStatusReaders({
  getAccountInformation,
  getAPIProvider,
  getAWSRegion,
  getDefaultVertexRegion,
  getProxyUrl,
  getMTLSConfig,
  isEnvTruthy,
  readEnvironment: name => process.env[name],
})

export const { loadAccountStatus, loadAPIProviderStatus } =
  authStatusReaders
