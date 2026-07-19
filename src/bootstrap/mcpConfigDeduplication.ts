import {
  dedupClaudeAiMcpServers as dedupClaudeAiConfigs,
  dedupPluginMcpServers as dedupPluginConfigs,
  type ClaudeAiMcpConfigDeduplicationDependencies,
  type McpConfigDeduplicationDependencies,
} from '../application/mcp/deduplicateConfigs.js'
import { getMcpServerSignature } from '../infrastructure/mcp/configIdentity.js'
import type { ScopedMcpServerConfig } from '../services/mcp/types.js'
import { logForDebugging } from '../utils/debug.js'
import { isMcpServerDisabled } from './mcpServerEnablement.js'

const pluginDependencies: McpConfigDeduplicationDependencies<ScopedMcpServerConfig> = {
  getSignature: getMcpServerSignature,
  logDebug: logForDebugging,
}

const claudeAiDependencies: ClaudeAiMcpConfigDeduplicationDependencies<ScopedMcpServerConfig> = {
  ...pluginDependencies,
  isManualServerDisabled: isMcpServerDisabled,
}

export function dedupPluginMcpServers(
  pluginServers: Readonly<Record<string, ScopedMcpServerConfig>>,
  manualServers: Readonly<Record<string, ScopedMcpServerConfig>>,
) {
  return dedupPluginConfigs<ScopedMcpServerConfig>(
    pluginServers,
    manualServers,
    pluginDependencies,
  )
}

export function dedupClaudeAiMcpServers(
  claudeAiServers: Readonly<Record<string, ScopedMcpServerConfig>>,
  manualServers: Readonly<Record<string, ScopedMcpServerConfig>>,
) {
  return dedupClaudeAiConfigs<ScopedMcpServerConfig>(
    claudeAiServers,
    manualServers,
    claudeAiDependencies,
  )
}
