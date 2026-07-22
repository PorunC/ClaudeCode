export type McpServerReconciliationPlan = {
  toRemove: string[]
  toAdd: string[]
  toReplace: string[]
}

/** Plan dynamic MCP server changes without performing connection side effects. */
export function planMcpServerReconciliation<CurrentConfig, DesiredConfig>(
  currentConfigs: Readonly<Record<string, CurrentConfig>>,
  desiredConfigs: Readonly<Record<string, DesiredConfig>>,
  areConfigsEqual: (
    currentConfig: CurrentConfig,
    desiredConfig: DesiredConfig,
  ) => boolean,
): McpServerReconciliationPlan {
  const currentNames = new Set(Object.keys(currentConfigs))
  const desiredNames = new Set(Object.keys(desiredConfigs))

  const toRemove = [...currentNames].filter(name => !desiredNames.has(name))
  const toAdd = [...desiredNames].filter(name => !currentNames.has(name))
  const toReplace = [...currentNames]
    .filter(name => desiredNames.has(name))
    .filter(name => {
      const currentConfig = currentConfigs[name]
      const desiredConfig = desiredConfigs[name]
      if (!currentConfig || !desiredConfig) return true
      return !areConfigsEqual(currentConfig, desiredConfig)
    })

  return { toRemove, toAdd, toReplace }
}
