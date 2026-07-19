export type KnownApiGateway =
  | 'litellm'
  | 'helicone'
  | 'portkey'
  | 'cloudflare-ai-gateway'
  | 'kong'
  | 'braintrust'
  | 'databricks'

const GATEWAY_FINGERPRINTS: Partial<
  Record<KnownApiGateway, { prefixes: string[] }>
> = {
  litellm: { prefixes: ['x-litellm-'] },
  helicone: { prefixes: ['helicone-'] },
  portkey: { prefixes: ['x-portkey-'] },
  'cloudflare-ai-gateway': { prefixes: ['cf-aig-'] },
  kong: { prefixes: ['x-kong-'] },
  braintrust: { prefixes: ['x-bt-'] },
}

const GATEWAY_HOST_SUFFIXES: Partial<
  Record<KnownApiGateway, string[]>
> = {
  databricks: [
    '.cloud.databricks.com',
    '.azuredatabricks.net',
    '.gcp.databricks.com',
  ],
}

/** Detect known AI gateways from response headers or provider hostnames. */
export function detectApiGateway(input: {
  headers?: Headers
  baseUrl?: string
}): KnownApiGateway | undefined {
  if (input.headers) {
    const headerNames: string[] = []
    input.headers.forEach((_value, key) => headerNames.push(key))
    for (const [gateway, { prefixes }] of Object.entries(
      GATEWAY_FINGERPRINTS,
    )) {
      if (
        prefixes.some(prefix =>
          headerNames.some(header => header.startsWith(prefix)),
        )
      ) {
        return gateway as KnownApiGateway
      }
    }
  }

  if (input.baseUrl) {
    try {
      const hostname = new URL(input.baseUrl).hostname.toLowerCase()
      for (const [gateway, suffixes] of Object.entries(
        GATEWAY_HOST_SUFFIXES,
      )) {
        if (suffixes.some(suffix => hostname.endsWith(suffix))) {
          return gateway as KnownApiGateway
        }
      }
    } catch {
      // Malformed base URLs are not gateway evidence.
    }
  }
  return undefined
}
