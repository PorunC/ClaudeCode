import {
  isMcpServerAllowedByPolicy as evaluateMcpServerPolicy,
  isMcpServerDenied as evaluateMcpServerDenylist,
  type McpServerPolicy,
  type McpServerPolicyConfig,
} from '../../domain/mcp/serverPolicy.js'

export type McpServerPolicyDependencies = {
  getPolicy(): McpServerPolicy
  getDenylist(): Pick<McpServerPolicy, 'deniedMcpServers'>
}

export type McpServerPolicyFilterResult<Config> = {
  allowed: Record<string, Config>
  blocked: string[]
}

export function isMcpServerDenied(
  serverName: string,
  config: McpServerPolicyConfig | undefined,
  dependencies: McpServerPolicyDependencies,
): boolean {
  return evaluateMcpServerDenylist({
    serverName,
    config,
    policy: dependencies.getDenylist(),
  })
}

export function isMcpServerAllowedByPolicy(
  serverName: string,
  config: McpServerPolicyConfig | undefined,
  dependencies: McpServerPolicyDependencies,
): boolean {
  return evaluateMcpServerPolicy({
    serverName,
    config,
    policy: dependencies.getPolicy(),
  })
}

export function filterMcpServersByPolicy<Config>(
  configs: Record<string, Config>,
  dependencies: McpServerPolicyDependencies,
  projectConfig: (config: Config) => McpServerPolicyConfig,
): McpServerPolicyFilterResult<Config> {
  const allowed: Record<string, Config> = {}
  const blocked: string[] = []

  for (const [name, config] of Object.entries(configs)) {
    const policyConfig = projectConfig(config)
    if (
      policyConfig.type === 'sdk' ||
      isMcpServerAllowedByPolicy(name, policyConfig, dependencies)
    ) {
      allowed[name] = config
    } else {
      blocked.push(name)
    }
  }

  return { allowed, blocked }
}
