export type DynamicMcpConfig = {
  readonly type?: string
}

export function normalizeDynamicMcpConfigArguments(
  arguments_: readonly string[],
): string[] {
  return arguments_.map(argument => argument.trim()).filter(Boolean)
}

export function mergeDynamicMcpConfigs<Config>(
  current: Readonly<Record<string, Config>>,
  next: Readonly<Record<string, Config>>,
): Record<string, Config> {
  return { ...current, ...next }
}

export function getNonSdkMcpServerNames<Config extends DynamicMcpConfig>(
  configs: Readonly<Record<string, Config>>,
): string[] {
  return Object.entries(configs)
    .filter(([, config]) => config.type !== 'sdk')
    .map(([name]) => name)
}

export function addDynamicScope<Config>(
  configs: Readonly<Record<string, Config>>,
): Record<string, Config & { scope: 'dynamic' }> {
  return Object.fromEntries(
    Object.entries(configs).map(([name, config]) => [
      name,
      { ...config, scope: 'dynamic' as const },
    ]),
  )
}
