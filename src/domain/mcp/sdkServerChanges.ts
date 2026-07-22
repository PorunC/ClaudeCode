export type McpSdkServerChangePlan = {
  added: string[]
  removed: string[]
}

/** Plan SDK-managed server additions and removals by configuration name. */
export function planMcpSdkServerChanges(
  currentConfigs: Readonly<Record<string, unknown>>,
  desiredConfigs: Readonly<Record<string, unknown>>,
): McpSdkServerChangePlan {
  const currentNames = new Set(Object.keys(currentConfigs))
  const desiredNames = new Set(Object.keys(desiredConfigs))

  return {
    added: [...desiredNames].filter(name => !currentNames.has(name)),
    removed: [...currentNames].filter(name => !desiredNames.has(name)),
  }
}
