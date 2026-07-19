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
import { getClaudeCodeMcpConfigs } from '../../bootstrap/claudeCodeMcpConfigs.js'
import { unwrapCcrProxyUrl } from '../../domain/mcp/configIdentity.js'
import { getMcpServerSignature } from '../../infrastructure/mcp/configIdentity.js'
import type { PluginError } from '../../types/plugin.js'
import { logForDebugging } from '../../utils/debug.js'
import { fetchClaudeAIMcpConfigsIfEligible } from './claudeai.js'
import {
  parseMcpConfig,
  parseMcpConfigFromFilePath,
} from '../../infrastructure/mcp/configParser.js'
import type { ScopedMcpServerConfig } from './types.js'

export {
  filterMcpServersByPolicy,
  addMcpConfig,
  doesEnterpriseMcpConfigExist,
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

/**
 * Get all MCP configurations across all scopes, including claude.ai servers.
 * This may be slow due to network calls - use getClaudeCodeMcpConfigs() for fast startup.
 * @returns All server configurations with appropriate scopes
 */
export async function getAllMcpConfigs(): Promise<{
  servers: Record<string, ScopedMcpServerConfig>
  errors: PluginError[]
}> {
  // In enterprise mode, don't load claude.ai servers (enterprise has exclusive control)
  if (doesEnterpriseMcpConfigExist()) {
    return getClaudeCodeMcpConfigs()
  }

  // Kick off the claude.ai fetch before getClaudeCodeMcpConfigs so it overlaps
  // with loadAllPluginsCacheOnly() inside. Memoized — the awaited call below is a cache hit.
  const claudeaiPromise = fetchClaudeAIMcpConfigsIfEligible()
  const { servers: claudeCodeServers, errors } = await getClaudeCodeMcpConfigs(
    {},
    claudeaiPromise,
  )
  const { allowed: claudeaiMcpServers } = filterMcpServersByPolicy(
    await claudeaiPromise,
  )

  // Suppress claude.ai connectors that duplicate an enabled manual server.
  // Keys never collide (`slack` vs `claude.ai Slack`) so the merge below
  // won't catch this — need content-based dedup by URL signature.
  const { servers: dedupedClaudeAi } = dedupClaudeAiMcpServers(
    claudeaiMcpServers,
    claudeCodeServers,
  )

  // Merge with claude.ai having lowest precedence
  const servers = Object.assign({}, dedupedClaudeAi, claudeCodeServers)

  return { servers, errors }
}

/**
 * Check if all MCP servers in a config are allowed with enterprise MCP config.
 */
export function areMcpConfigsAllowedWithEnterpriseMcpConfig(
  configs: Record<string, ScopedMcpServerConfig>,
): boolean {
  // NOTE: While all SDK MCP servers should be safe from a security perspective, we are still discussing
  // what the best way to do this is. In the meantime, we are limiting this to claude-vscode for now to
  // unbreak the VSCode extension for certain enterprise customers who have enterprise MCP config enabled.
  // https://anthropic.slack.com/archives/C093UA0KLD7/p1764975463670109
  return Object.values(configs).every(
    c => c.type === 'sdk' && c.name === 'claude-vscode',
  )
}
