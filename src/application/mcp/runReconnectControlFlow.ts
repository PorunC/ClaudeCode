export type RunMcpReconnectControlFlowOptions<Config, Result> = {
  serverName: string
  config: Config
  reconnect: (serverName: string, config: Config) => Promise<Result>
  publishAppState: (result: Result) => void
  publishDynamicState?: (result: Result) => void
}

/** Reconnect one MCP server, then publish its app and optional dynamic state. */
export async function runMcpReconnectControlFlow<Config, Result>(
  options: RunMcpReconnectControlFlowOptions<Config, Result>,
): Promise<Result> {
  const result = await options.reconnect(options.serverName, options.config)
  options.publishAppState(result)
  options.publishDynamicState?.(result)
  return result
}
