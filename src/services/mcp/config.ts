import {
  dedupClaudeAiMcpServers as dedupClaudeAiConfigs,
  dedupPluginMcpServers as dedupPluginConfigs,
} from '../../application/mcp/deduplicateConfigs.js'
import {
  isMcpServerDisabled,
  setMcpServerEnabled,
} from '../../bootstrap/mcpServerEnablement.js'
import {
  filterMcpServersByPolicy,
  shouldAllowManagedMcpServersOnly,
} from '../../bootstrap/mcpServerPolicy.js'
import {
  getEnterpriseMcpFilePath,
  getMcpConfigsByScope,
  getProjectMcpConfigsFromCwd,
} from '../../bootstrap/mcpConfigScopes.js'
import {
  addMcpConfig,
  doesEnterpriseMcpConfigExist,
  removeMcpConfig,
} from '../../bootstrap/mcpConfigMutations.js'
import { getMcpConfigByName } from '../../bootstrap/mcpConfigLookup.js'
import {
  getAllMcpConfigs,
  getClaudeCodeMcpConfigs,
} from '../../bootstrap/claudeCodeMcpConfigs.js'
import { unwrapCcrProxyUrl } from '../../domain/mcp/configIdentity.js'
import { areMcpConfigsAllowedWithEnterpriseMcpConfig } from '../../domain/mcp/serverPolicy.js'
import { getMcpServerSignature } from '../../infrastructure/mcp/configIdentity.js'
import { logForDebugging } from '../../utils/debug.js'
import {
  parseMcpConfig,
  parseMcpConfigFromFilePath,
} from '../../infrastructure/mcp/configParser.js'
import type { ScopedMcpServerConfig } from './types.js'

export {
  areMcpConfigsAllowedWithEnterpriseMcpConfig,
  filterMcpServersByPolicy,
  addMcpConfig,
  doesEnterpriseMcpConfigExist,
  getAllMcpConfigs,
  getClaudeCodeMcpConfigs,
  getEnterpriseMcpFilePath,
  getMcpConfigByName,
  getMcpConfigsByScope,
  getMcpServerSignature,
  isMcpServerDisabled,
  parseMcpConfig,
  parseMcpConfigFromFilePath,
  removeMcpConfig,
  getProjectMcpConfigsFromCwd,
  setMcpServerEnabled,
  shouldAllowManagedMcpServersOnly,
  unwrapCcrProxyUrl,
}

/**
 * Filter plugin MCP servers, dropping any whose signature matches a
 * manually-configured server or an earlier-loaded plugin server.
 * Manual wins over plugin; between plugins, first-loaded wins.
 *
 * Plugin servers are namespaced `plugin:name:server` so they never key-collide
 * with manual servers in the merge — this content-based check catches the case
 * where both actually launch the same underlying process/connection.
 */
export function dedupPluginMcpServers(
  pluginServers: Record<string, ScopedMcpServerConfig>,
  manualServers: Record<string, ScopedMcpServerConfig>,
): {
  servers: Record<string, ScopedMcpServerConfig>
  suppressed: Array<{ name: string; duplicateOf: string }>
} {
  return dedupPluginConfigs<ScopedMcpServerConfig>(pluginServers, manualServers, {
    getSignature: getMcpServerSignature,
    logDebug: logForDebugging,
  })
}

/**
 * Filter claude.ai connectors, dropping any whose signature matches an enabled
 * manually-configured server. Manual wins: a user who wrote .mcp.json or ran
 * `claude mcp add` expressed higher intent than a connector toggled in the web UI.
 *
 * Connector keys are `claude.ai <DisplayName>` so they never key-collide with
 * manual servers in the merge — this content-based check catches the case where
 * both point at the same underlying URL (e.g. `mcp__slack__*` and
 * `mcp__claude_ai_Slack__*` both hitting mcp.slack.com, ~600 chars/turn wasted).
 *
 * Only enabled manual servers count as dedup targets — a disabled manual server
 * mustn't suppress its connector twin, or neither runs.
 */
export function dedupClaudeAiMcpServers(
  claudeAiServers: Record<string, ScopedMcpServerConfig>,
  manualServers: Record<string, ScopedMcpServerConfig>,
): {
  servers: Record<string, ScopedMcpServerConfig>
  suppressed: Array<{ name: string; duplicateOf: string }>
} {
  return dedupClaudeAiConfigs<ScopedMcpServerConfig>(claudeAiServers, manualServers, {
    getSignature: getMcpServerSignature,
    isManualServerDisabled: isMcpServerDisabled,
    logDebug: logForDebugging,
  })
}
