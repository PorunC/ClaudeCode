export type McpServerIdentityConfig = {
  readonly type?: string
  readonly command?: string
  readonly args?: readonly string[]
  readonly url?: string
}

export type SerializeMcpCommand = (command: readonly unknown[]) => string

const CCR_PROXY_PATH_MARKERS = [
  '/v2/session_ingress/shttp/mcp/',
  '/v2/ccr-sessions/',
]

export function unwrapCcrProxyUrl(url: string): string {
  if (!CCR_PROXY_PATH_MARKERS.some(marker => url.includes(marker))) {
    return url
  }
  try {
    const parsed = new URL(url)
    return parsed.searchParams.get('mcp_url') || url
  } catch {
    return url
  }
}

export function commandArraysMatch(
  left: readonly string[],
  right: readonly string[],
): boolean {
  if (left.length !== right.length) return false
  return left.every((value, index) => value === right[index])
}

export function getServerCommandArray(
  config: McpServerIdentityConfig,
): string[] | null {
  if (config.type !== undefined && config.type !== 'stdio') return null
  return [config.command!, ...(config.args ?? [])]
}

export function getServerUrl(
  config: McpServerIdentityConfig,
): string | null {
  return config.url ?? null
}

export function getMcpServerSignature(
  config: McpServerIdentityConfig,
  serializeCommand: SerializeMcpCommand,
): string | null {
  const command = getServerCommandArray(config)
  if (command) {
    return `stdio:${serializeCommand(command)}`
  }
  const url = getServerUrl(config)
  if (url) {
    return `url:${unwrapCcrProxyUrl(url)}`
  }
  return null
}
