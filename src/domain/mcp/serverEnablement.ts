export type McpServerEnablementConfig = {
  readonly enabledMcpServers?: readonly string[]
  readonly disabledMcpServers?: readonly string[]
}

export function isDefaultDisabledMcpServer(input: {
  name: string
  defaultDisabledServer: string | null
}): boolean {
  return (
    input.defaultDisabledServer !== null &&
    input.name === input.defaultDisabledServer
  )
}

export function isMcpServerDisabled(input: {
  name: string
  defaultDisabledServer: string | null
  config: McpServerEnablementConfig
}): boolean {
  if (isDefaultDisabledMcpServer(input)) {
    return !(input.config.enabledMcpServers ?? []).includes(input.name)
  }
  return (input.config.disabledMcpServers ?? []).includes(input.name)
}
