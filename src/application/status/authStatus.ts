export type AccountStatusInfo = Readonly<{
  subscription?: string
  tokenSource?: string
  apiKeySource?: string
  organization?: string
  email?: string
}>

export type AccountStatusSnapshot = Readonly<{
  accountInfo: AccountStatusInfo | undefined
  isDemo: boolean
}>

export type APIProviderStatus = Readonly<{
  apiProvider: 'firstParty' | 'bedrock' | 'vertex' | 'foundry'
  anthropicBaseUrl?: string
  bedrockBaseUrl?: string
  awsRegion?: string
  isBedrockAuthSkipped?: boolean
  vertexBaseUrl?: string
  gcpProject?: string
  defaultVertexRegion?: string
  isVertexAuthSkipped?: boolean
  foundryBaseUrl?: string
  foundryResource?: string
  isFoundryAuthSkipped?: boolean
  proxyUrl?: string
  additionalCACertificates?: string
  mtlsClientCertificate?: string
  mtlsClientKey?: string
}>

export type LoadAccountStatus = () => AccountStatusSnapshot
export type LoadAPIProviderStatus = () => APIProviderStatus
