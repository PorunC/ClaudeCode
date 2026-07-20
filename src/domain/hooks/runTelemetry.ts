export type HookTelemetryCandidate = {
  hook: {
    type: string
    internal?: boolean
  }
  pluginId?: string
}

export type HookRunTelemetrySummary = {
  userHookCount: number
  hookTypeCounts: Record<string, number>
  pluginHookCounts?: Record<string, number>
}

/** Build privacy-preserving telemetry dimensions for one Hook batch. */
export function buildHookRunTelemetrySummary(
  hooks: HookTelemetryCandidate[],
  officialMarketplaceNames: ReadonlySet<string>,
): HookRunTelemetrySummary {
  const userHooks = hooks.filter(
    entry =>
      !(entry.hook.type === 'callback' && entry.hook.internal === true),
  )
  const hookTypeCounts: Record<string, number> = {}
  for (const entry of userHooks) {
    hookTypeCounts[entry.hook.type] =
      (hookTypeCounts[entry.hook.type] || 0) + 1
  }

  const pluginHooks = userHooks.filter(entry => entry.pluginId)
  let pluginHookCounts: Record<string, number> | undefined
  if (pluginHooks.length > 0) {
    pluginHookCounts = {}
    for (const entry of pluginHooks) {
      const pluginId = entry.pluginId!
      const atIndex = pluginId.lastIndexOf('@')
      const isOfficial =
        atIndex > 0 &&
        officialMarketplaceNames.has(pluginId.slice(atIndex + 1))
      const key = isOfficial ? pluginId : 'third-party'
      pluginHookCounts[key] = (pluginHookCounts[key] || 0) + 1
    }
  }

  return {
    userHookCount: userHooks.length,
    hookTypeCounts,
    pluginHookCounts,
  }
}
