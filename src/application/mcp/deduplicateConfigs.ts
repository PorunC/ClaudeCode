import {
  getClaudeAiMcpConfigDeduplicationDecision,
  getPluginMcpConfigDeduplicationDecision,
  indexMcpConfigSignatures,
  recordMcpConfigSignature,
  type McpConfigSignatureResolver,
  type McpConfigSuppression,
} from '../../domain/mcp/configDeduplication.js'

export type McpConfigDeduplicationDependencies<Config> = {
  getSignature: McpConfigSignatureResolver<Config>
  logDebug(message: string): void
}

export type ClaudeAiMcpConfigDeduplicationDependencies<Config> =
  McpConfigDeduplicationDependencies<Config> & {
    isManualServerDisabled(name: string): boolean
  }

export type McpConfigDeduplicationResult<Config> = {
  servers: Record<string, Config>
  suppressed: McpConfigSuppression[]
}

export function dedupPluginMcpServers<Config>(
  pluginServers: Readonly<Record<string, Config>>,
  manualServers: Readonly<Record<string, Config>>,
  dependencies: McpConfigDeduplicationDependencies<Config>,
): McpConfigDeduplicationResult<Config> {
  const manualSignatures = indexMcpConfigSignatures(
    manualServers,
    dependencies.getSignature,
  )
  const pluginSignatures = new Map<string, string>()
  const servers: Record<string, Config> = {}
  const suppressed: McpConfigSuppression[] = []

  for (const [name, config] of Object.entries(pluginServers)) {
    const decision = getPluginMcpConfigDeduplicationDecision({
      name,
      signature: dependencies.getSignature(config),
      manualSignatures,
      pluginSignatures,
    })
    if (decision.type === 'keep') {
      servers[name] = config
      continue
    }

    dependencies.logDebug(
      decision.duplicateKind === 'manual'
        ? `Suppressing plugin MCP server "${name}": duplicates manually-configured "${decision.duplicateOf}"`
        : `Suppressing plugin MCP server "${name}": duplicates earlier plugin server "${decision.duplicateOf}"`,
    )
    suppressed.push({ name, duplicateOf: decision.duplicateOf })
  }
  return { servers, suppressed }
}

export function dedupClaudeAiMcpServers<Config>(
  claudeAiServers: Readonly<Record<string, Config>>,
  manualServers: Readonly<Record<string, Config>>,
  dependencies: ClaudeAiMcpConfigDeduplicationDependencies<Config>,
): McpConfigDeduplicationResult<Config> {
  const manualSignatures = new Map<string, string>()
  for (const [name, config] of Object.entries(manualServers)) {
    if (dependencies.isManualServerDisabled(name)) continue
    recordMcpConfigSignature(
      manualSignatures,
      name,
      dependencies.getSignature(config),
    )
  }

  const servers: Record<string, Config> = {}
  const suppressed: McpConfigSuppression[] = []
  for (const [name, config] of Object.entries(claudeAiServers)) {
    const decision = getClaudeAiMcpConfigDeduplicationDecision({
      signature: dependencies.getSignature(config),
      manualSignatures,
    })
    if (decision.type === 'keep') {
      servers[name] = config
      continue
    }

    dependencies.logDebug(
      `Suppressing claude.ai connector "${name}": duplicates manually-configured "${decision.duplicateOf}"`,
    )
    suppressed.push({ name, duplicateOf: decision.duplicateOf })
  }
  return { servers, suppressed }
}
