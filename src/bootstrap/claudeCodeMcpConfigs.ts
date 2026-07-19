import {
  loadClaudeCodeMcpConfigs,
  type LoadClaudeCodeMcpConfigDependencies,
} from '../application/mcp/loadClaudeCodeConfigs.js'
import {
  loadAllMcpConfigs,
  type LoadAllMcpConfigDependencies,
} from '../application/mcp/loadAllMcpConfigs.js'
import type {
  LoadedPlugin,
  PluginError,
} from '../types/plugin.js'
import { getPluginErrorMessage } from '../types/plugin.js'
import { getPluginMcpServers } from '../utils/plugins/mcpPluginIntegration.js'
import { loadAllPluginsCacheOnly } from '../utils/plugins/pluginLoader.js'
import { logForDebugging } from '../utils/debug.js'
import { logError } from '../utils/log.js'
import type { ScopedMcpServerConfig } from '../services/mcp/types.js'
import { getProjectMcpServerStatus } from '../services/mcp/utils.js'
import { fetchClaudeAIMcpConfigsIfEligible } from '../services/mcp/claudeai.js'
import {
  dedupClaudeAiMcpServers,
  dedupPluginMcpServers,
} from './mcpConfigDeduplication.js'
import { doesEnterpriseMcpConfigExist } from './mcpConfigMutations.js'
import { getMcpConfigsByScope } from './mcpConfigScopes.js'
import { isMcpServerDisabled } from './mcpServerEnablement.js'
import {
  filterMcpServersByPolicy,
  isMcpServerAllowedByPolicy,
} from './mcpServerPolicy.js'
import { isRestrictedToPluginOnly } from '../utils/settings/pluginOnlyPolicy.js'

const claudeCodeDependencies: LoadClaudeCodeMcpConfigDependencies<
  ScopedMcpServerConfig,
  LoadedPlugin,
  PluginError
> = {
  readScope: scope => getMcpConfigsByScope(scope),
  doesEnterpriseConfigExist: () => doesEnterpriseMcpConfigExist(),
  shouldUseEnterpriseScopeOnly: () => isRestrictedToPluginOnly('mcp'),
  isServerAllowed: (name, config) =>
    isMcpServerAllowedByPolicy(name, config),
  isServerDisabled: name => isMcpServerDisabled(name),
  loadPlugins: () => loadAllPluginsCacheOnly(),
  loadPluginServers: (plugin, errors) =>
    getPluginMcpServers(plugin, errors),
  getProjectServerStatus: name => getProjectMcpServerStatus(name),
  deduplicatePluginServers: (pluginServers, manualServers) =>
    dedupPluginMcpServers(pluginServers, manualServers),
  formatPluginError: error => getPluginErrorMessage(error),
  createSuppressionError: input => ({
    type: 'mcp-server-suppressed-duplicate',
    ...input,
  }),
  logOperationalError: message => logError(new Error(message)),
  logDebug: logForDebugging,
}

export function getClaudeCodeMcpConfigs(
  dynamicServers: Record<string, ScopedMcpServerConfig> = {},
  extraDedupTargets: Promise<
    Record<string, ScopedMcpServerConfig>
  > = Promise.resolve({}),
): Promise<{
  servers: Record<string, ScopedMcpServerConfig>
  errors: PluginError[]
}> {
  return loadClaudeCodeMcpConfigs(
    dynamicServers,
    extraDedupTargets,
    claudeCodeDependencies,
  )
}

const allConfigDependencies: LoadAllMcpConfigDependencies<
  ScopedMcpServerConfig,
  PluginError
> = {
  doesEnterpriseConfigExist: () => doesEnterpriseMcpConfigExist(),
  fetchConnectorConfigs: () => fetchClaudeAIMcpConfigsIfEligible(),
  loadClaudeCodeConfigs: (dynamicServers, extraDedupTargets) =>
    getClaudeCodeMcpConfigs(dynamicServers, extraDedupTargets),
  filterConnectorConfigs: configs =>
    filterMcpServersByPolicy(configs).allowed,
  deduplicateConnectorConfigs: (connectorServers, manualServers) =>
    dedupClaudeAiMcpServers(connectorServers, manualServers),
}

/** Load local, plugin, and eligible claude.ai MCP configurations. */
export function getAllMcpConfigs(): Promise<{
  servers: Record<string, ScopedMcpServerConfig>
  errors: PluginError[]
}> {
  return loadAllMcpConfigs(allConfigDependencies)
}
