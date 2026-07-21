export type StatusTextProperty = {
  label?: string
  value: string
}

export type AccountStatusInfo = Readonly<{
  subscription?: string
  tokenSource?: string
  apiKeySource?: string
  organization?: string
  email?: string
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

/** Format account facts for terminal status presentations. */
export function formatAccountStatusProperties(
  accountInfo: AccountStatusInfo | undefined,
  isDemo: boolean,
): StatusTextProperty[] {
  if (!accountInfo) return []

  const properties: StatusTextProperty[] = []
  if (accountInfo.subscription) {
    properties.push({
      label: 'Login method',
      value: `${accountInfo.subscription} Account`,
    })
  }
  if (accountInfo.tokenSource) {
    properties.push({
      label: 'Auth token',
      value: accountInfo.tokenSource,
    })
  }
  if (accountInfo.apiKeySource) {
    properties.push({
      label: 'API key',
      value: accountInfo.apiKeySource,
    })
  }
  if (accountInfo.organization && !isDemo) {
    properties.push({
      label: 'Organization',
      value: accountInfo.organization,
    })
  }
  if (accountInfo.email && !isDemo) {
    properties.push({
      label: 'Email',
      value: accountInfo.email,
    })
  }
  return properties
}

/** Format API provider facts without reading environment or TLS state. */
export function formatAPIProviderStatusProperties(
  status: APIProviderStatus,
): StatusTextProperty[] {
  const properties: StatusTextProperty[] = []

  if (status.apiProvider !== 'firstParty') {
    const providerLabel = {
      bedrock: 'AWS Bedrock',
      vertex: 'Google Vertex AI',
      foundry: 'Microsoft Foundry',
    }[status.apiProvider]
    properties.push({
      label: 'API provider',
      value: providerLabel,
    })
  }

  if (status.apiProvider === 'firstParty') {
    if (status.anthropicBaseUrl) {
      properties.push({
        label: 'Anthropic base URL',
        value: status.anthropicBaseUrl,
      })
    }
  } else if (status.apiProvider === 'bedrock') {
    if (status.bedrockBaseUrl) {
      properties.push({
        label: 'Bedrock base URL',
        value: status.bedrockBaseUrl,
      })
    }
    if (status.awsRegion !== undefined) {
      properties.push({
        label: 'AWS region',
        value: status.awsRegion,
      })
    }
    if (status.isBedrockAuthSkipped) {
      properties.push({ value: 'AWS auth skipped' })
    }
  } else if (status.apiProvider === 'vertex') {
    if (status.vertexBaseUrl) {
      properties.push({
        label: 'Vertex base URL',
        value: status.vertexBaseUrl,
      })
    }
    if (status.gcpProject) {
      properties.push({
        label: 'GCP project',
        value: status.gcpProject,
      })
    }
    if (status.defaultVertexRegion !== undefined) {
      properties.push({
        label: 'Default region',
        value: status.defaultVertexRegion,
      })
    }
    if (status.isVertexAuthSkipped) {
      properties.push({ value: 'GCP auth skipped' })
    }
  } else {
    if (status.foundryBaseUrl) {
      properties.push({
        label: 'Microsoft Foundry base URL',
        value: status.foundryBaseUrl,
      })
    }
    if (status.foundryResource) {
      properties.push({
        label: 'Microsoft Foundry resource',
        value: status.foundryResource,
      })
    }
    if (status.isFoundryAuthSkipped) {
      properties.push({ value: 'Microsoft Foundry auth skipped' })
    }
  }

  if (status.proxyUrl) {
    properties.push({ label: 'Proxy', value: status.proxyUrl })
  }
  if (status.additionalCACertificates) {
    properties.push({
      label: 'Additional CA cert(s)',
      value: status.additionalCACertificates,
    })
  }
  if (status.mtlsClientCertificate) {
    properties.push({
      label: 'mTLS client cert',
      value: status.mtlsClientCertificate,
    })
  }
  if (status.mtlsClientKey) {
    properties.push({
      label: 'mTLS client key',
      value: status.mtlsClientKey,
    })
  }

  return properties
}
