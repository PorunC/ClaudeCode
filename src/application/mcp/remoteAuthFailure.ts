export type McpRemoteAuthTransport = 'sse' | 'http' | 'claudeai-proxy'

export type McpRemoteAuthRequiredReport = {
  transportType: McpRemoteAuthTransport
  mcpServerBaseUrl?: string
}

export type HandleMcpRemoteAuthFailureOptions = {
  transportType: McpRemoteAuthTransport
  mcpServerBaseUrl?: string
  recordAuthRequired: (report: McpRemoteAuthRequiredReport) => void
  logDebug: (message: string) => void
  setAuthCache: () => void
}

/** Apply the remote-auth failure policy while keeping persistence and analytics injected. */
export function handleMcpRemoteAuthFailure(
  options: HandleMcpRemoteAuthFailureOptions,
): void {
  options.recordAuthRequired({
    transportType: options.transportType,
    ...(options.mcpServerBaseUrl
      ? { mcpServerBaseUrl: options.mcpServerBaseUrl }
      : {}),
  })

  const label: Record<McpRemoteAuthTransport, string> = {
    sse: 'SSE',
    http: 'HTTP',
    'claudeai-proxy': 'claude.ai proxy',
  }
  options.logDebug(
    `Authentication required for ${label[options.transportType]} server`,
  )
  options.setAuthCache()
}
