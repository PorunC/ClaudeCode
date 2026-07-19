import {
  filterMcpServersByPolicy as filterServerConfigs,
  isMcpServerAllowedByPolicy as evaluateMcpServerPolicy,
  isMcpServerDenied as evaluateMcpServerDenylist,
  type McpServerPolicyDependencies,
} from '../application/mcp/filterServerPolicy.js'
import type { McpServerPolicy, McpServerPolicyConfig } from '../domain/mcp/serverPolicy.js'
import {
  getInitialSettings,
  getSettingsForSource,
} from '../utils/settings/settings.js'

function shouldUseManagedAllowlist(): boolean {
  return (
    getSettingsForSource('policySettings')?.allowManagedMcpServersOnly === true
  )
}

function getDenylist(): Pick<McpServerPolicy, 'deniedMcpServers'> {
  return { deniedMcpServers: getInitialSettings().deniedMcpServers }
}

function getPolicy(): McpServerPolicy {
  const denylist = getDenylist()
  const allowlistSettings = shouldUseManagedAllowlist()
    ? getSettingsForSource('policySettings')
    : getInitialSettings()

  return {
    allowedMcpServers: allowlistSettings?.allowedMcpServers,
    deniedMcpServers: denylist.deniedMcpServers,
  }
}

const dependencies: McpServerPolicyDependencies = { getPolicy, getDenylist }

export function shouldAllowManagedMcpServersOnly(): boolean {
  return shouldUseManagedAllowlist()
}

export function isMcpServerDenied(
  serverName: string,
  config?: McpServerPolicyConfig,
): boolean {
  return evaluateMcpServerDenylist(serverName, config, dependencies)
}

export function isMcpServerAllowedByPolicy(
  serverName: string,
  config?: McpServerPolicyConfig,
): boolean {
  return evaluateMcpServerPolicy(serverName, config, dependencies)
}

export function filterMcpServersByPolicy<Config>(
  configs: Record<string, Config>,
) {
  return filterServerConfigs(configs, dependencies, config =>
    config as McpServerPolicyConfig,
  )
}
