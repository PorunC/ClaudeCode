export type ClearMcpServerAuthOptions<Config, Result> = {
  serverName: string
  config: Config
  revokeTokens: (serverName: string, config: Config) => Promise<void>
  reconnect: (serverName: string, config: Config) => Promise<Result>
}

/** Revoke one server's credentials before reconnecting its published state. */
export async function clearMcpServerAuth<Config, Result>(
  options: ClearMcpServerAuthOptions<Config, Result>,
): Promise<Result> {
  await options.revokeTokens(options.serverName, options.config)
  return options.reconnect(options.serverName, options.config)
}
