import {
  shouldReportBuiltinMcpToggle,
  updateMcpServerEnablement,
  type McpServerEnablementConfig,
} from '../../domain/mcp/serverEnablement.js'

export type McpServerEnablementDependencies<
  Config extends McpServerEnablementConfig,
> = {
  isDefaultDisabledServer(name: string): boolean
  isServerDisabled(name: string): boolean
  updateConfig(updater: (config: Config) => Config): void
  recordBuiltinToggle(name: string, enabled: boolean): void
}

/** Persist one MCP enablement transition before publishing its telemetry. */
export function setMcpServerEnabled<
  Config extends McpServerEnablementConfig,
>(
  name: string,
  enabled: boolean,
  dependencies: McpServerEnablementDependencies<Config>,
): void {
  const defaultDisabled = dependencies.isDefaultDisabledServer(name)
  const reportBuiltinToggle = shouldReportBuiltinMcpToggle({
    isDefaultDisabledServer: defaultDisabled,
    currentlyDisabled: defaultDisabled
      ? dependencies.isServerDisabled(name)
      : false,
    enabled,
  })

  dependencies.updateConfig(current =>
    updateMcpServerEnablement({
      config: current,
      name,
      enabled,
      isDefaultDisabledServer:
        dependencies.isDefaultDisabledServer(name),
    }),
  )

  if (reportBuiltinToggle) {
    dependencies.recordBuiltinToggle(name, enabled)
  }
}
