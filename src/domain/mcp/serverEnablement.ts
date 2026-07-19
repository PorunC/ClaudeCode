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

function setMembership(
  values: readonly string[],
  name: string,
  shouldContain: boolean,
): readonly string[] {
  const contains = values.includes(name)
  if (contains === shouldContain) return values
  return shouldContain
    ? [...values, name]
    : values.filter(value => value !== name)
}

export function updateMcpServerEnablement<
  Config extends McpServerEnablementConfig,
>(input: {
  config: Config
  name: string
  enabled: boolean
  isDefaultDisabledServer: boolean
}): Config {
  if (input.isDefaultDisabledServer) {
    const previous = input.config.enabledMcpServers ?? []
    const next = setMembership(previous, input.name, input.enabled)
    return next === previous
      ? input.config
      : ({ ...input.config, enabledMcpServers: next } as Config)
  }

  const previous = input.config.disabledMcpServers ?? []
  const next = setMembership(previous, input.name, !input.enabled)
  return next === previous
    ? input.config
    : ({ ...input.config, disabledMcpServers: next } as Config)
}

export function shouldReportBuiltinMcpToggle(input: {
  isDefaultDisabledServer: boolean
  currentlyDisabled: boolean
  enabled: boolean
}): boolean {
  return (
    input.isDefaultDisabledServer &&
    input.currentlyDisabled === input.enabled
  )
}
