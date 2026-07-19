import {
  dedupClaudeAiMcpServers as dedupClaudeAiConfigs,
  dedupPluginMcpServers as dedupPluginConfigs,
  type ClaudeAiMcpConfigDeduplicationDependencies,
  type McpConfigDeduplicationDependencies,
  type McpConfigDeduplicationResult,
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

/**
 * Suppress plugin servers that duplicate manual or earlier plugin servers.
 * Manual wins over plugin; between plugins, first-loaded wins.
 */
export function dedupPluginMcpServers(
  pluginServers: Readonly<Record<string, ScopedMcpServerConfig>>,
  manualServers: Readonly<Record<string, ScopedMcpServerConfig>>,
): McpConfigDeduplicationResult<ScopedMcpServerConfig> {
  return dedupPluginConfigs<ScopedMcpServerConfig>(
    pluginServers,
    manualServers,
    pluginDependencies,
  )
}

/**
 * Suppress claude.ai connectors that duplicate an enabled manual server.
 * Disabled manual servers are not valid deduplication targets.
 */
export function dedupClaudeAiMcpServers(
  claudeAiServers: Readonly<Record<string, ScopedMcpServerConfig>>,
  manualServers: Readonly<Record<string, ScopedMcpServerConfig>>,
): McpConfigDeduplicationResult<ScopedMcpServerConfig> {
  return dedupClaudeAiConfigs<ScopedMcpServerConfig>(
    claudeAiServers,
    manualServers,
    claudeAiDependencies,
  )
}
