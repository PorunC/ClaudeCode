import {
  addDynamicScope,
  getNonSdkMcpServerNames,
  mergeDynamicMcpConfigs,
  normalizeDynamicMcpConfigArguments,
  type DynamicMcpConfig,
} from '../../domain/mcp/dynamicConfig.js'

export type DynamicMcpConfigParseResult<Config, ValidationError> = {
  configs: Record<string, Config> | null
  errors: ValidationError[]
}

export type DynamicMcpConfigDependencies<
  Config extends DynamicMcpConfig,
  ScopedConfig extends Config & { scope: 'dynamic' },
  ValidationError,
> = {
  tryParseJson(value: string): unknown
  parseConfigObject(
    value: unknown,
  ): DynamicMcpConfigParseResult<Config, ValidationError>
  parseConfigFile(
    path: string,
  ): DynamicMcpConfigParseResult<Config, ValidationError>
  findReservedNameError(names: readonly string[]): Promise<string | null>
  filterByPolicy(configs: Record<string, ScopedConfig>): {
    allowed: Record<string, ScopedConfig>
    blocked: string[]
  }
}

export type DynamicMcpConfigLoadResult<ScopedConfig, ValidationError> =
  | {
      status: 'validation-error'
      errors: ValidationError[]
    }
  | {
      status: 'reserved-name-error'
      error: string
    }
  | {
      status: 'success'
      configs: Record<string, ScopedConfig>
      blocked: string[]
    }

/** Load CLI-supplied MCP configs while keeping parsing and policy behind ports. */
export async function loadDynamicMcpConfig<
  Config extends DynamicMcpConfig,
  ScopedConfig extends Config & { scope: 'dynamic' },
  ValidationError,
>(
  configArguments: readonly string[],
  dependencies: DynamicMcpConfigDependencies<
    Config,
    ScopedConfig,
    ValidationError
  >,
): Promise<DynamicMcpConfigLoadResult<ScopedConfig, ValidationError>> {
  const processedConfigs =
    normalizeDynamicMcpConfigArguments(configArguments)
  let allConfigs: Record<string, Config> = {}
  const allErrors: ValidationError[] = []

  for (const configItem of processedConfigs) {
    const parsedJson = dependencies.tryParseJson(configItem)
    const result = parsedJson
      ? dependencies.parseConfigObject(parsedJson)
      : dependencies.parseConfigFile(configItem)

    // A successfully parsed config wins over warnings returned beside it,
    // matching the established CLI behavior for environment expansion.
    if (result.configs) {
      allConfigs = mergeDynamicMcpConfigs(allConfigs, result.configs)
    } else {
      allErrors.push(...result.errors)
    }
  }

  if (allErrors.length > 0) {
    return { status: 'validation-error', errors: allErrors }
  }
  if (Object.keys(allConfigs).length === 0) {
    return { status: 'success', configs: {}, blocked: [] }
  }

  // SDK hosts own their server naming and transport, so reserved-name policy
  // applies only to CLI-managed servers.
  const reservedNameError = await dependencies.findReservedNameError(
    getNonSdkMcpServerNames(allConfigs),
  )
  if (reservedNameError) {
    return { status: 'reserved-name-error', error: reservedNameError }
  }

  // Apply policy after scope projection so every downstream consumer receives
  // the same filtered dynamic set.
  const scopedConfigs = addDynamicScope(allConfigs) as Record<
    string,
    ScopedConfig
  >
  const { allowed, blocked } = dependencies.filterByPolicy(scopedConfigs)
  return { status: 'success', configs: allowed, blocked }
}
