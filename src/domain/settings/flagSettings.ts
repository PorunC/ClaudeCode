export type InlineFlagSettings = Record<string, unknown>

/** Shallow-merge inline flag settings and treat null as a key deletion. */
export function mergeInlineFlagSettings(
  existing: InlineFlagSettings,
  incoming: InlineFlagSettings,
): InlineFlagSettings {
  const merged = { ...existing, ...incoming }
  for (const key of Object.keys(merged)) {
    if (merged[key] === null) delete merged[key]
  }
  return merged
}

export type FlagSettingsModelOverride =
  | { type: 'unchanged' }
  | { type: 'override'; model: string | undefined }

/** Preserve the explicit model-key semantics of SDK flag settings. */
export function resolveFlagSettingsModelOverride(
  incoming: InlineFlagSettings,
): FlagSettingsModelOverride {
  if (!('model' in incoming)) return { type: 'unchanged' }
  return {
    type: 'override',
    model: incoming.model != null ? String(incoming.model) : undefined,
  }
}

/** Preserve the historical truthy model argument used in switch breadcrumbs. */
export function getFlagSettingsModelBreadcrumbArgument(
  incoming: InlineFlagSettings,
): string {
  return incoming.model ? String(incoming.model) : 'default'
}
