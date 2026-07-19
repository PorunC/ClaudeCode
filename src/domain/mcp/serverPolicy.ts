import {
  commandArraysMatch,
  getServerCommandArray,
  getServerUrl,
  type McpServerIdentityConfig,
} from './configIdentity.js'

export type McpServerPolicyConfig = McpServerIdentityConfig

export type McpServerPolicyEntry = {
  readonly serverName?: string
  readonly serverCommand?: readonly string[]
  readonly serverUrl?: string
}

export type McpServerPolicy = {
  readonly allowedMcpServers?: readonly McpServerPolicyEntry[]
  readonly deniedMcpServers?: readonly McpServerPolicyEntry[]
}

export type EnterpriseCompatibleDynamicMcpConfig = {
  readonly type?: string
  readonly name?: string
}

/** Enterprise MCP permits only the internal VS Code SDK bridge dynamically. */
export function areMcpConfigsAllowedWithEnterpriseMcpConfig(
  configs: Readonly<
    Record<string, EnterpriseCompatibleDynamicMcpConfig>
  >,
): boolean {
  // This narrow exception preserves VS Code support for enterprise users.
  return Object.values(configs).every(
    config => config.type === 'sdk' && config.name === 'claude-vscode',
  )
}

function urlPatternToRegex(pattern: string): RegExp {
  const escaped = pattern.replace(/[.+?^${}()|[\]\\]/g, '\\$&')
  return new RegExp(`^${escaped.replace(/\*/g, '.*')}$`)
}

function urlMatchesPattern(url: string, pattern: string): boolean {
  return urlPatternToRegex(pattern).test(url)
}

function matchesEntry(
  serverName: string,
  config: McpServerPolicyConfig | undefined,
  entry: McpServerPolicyEntry,
): boolean {
  if (entry.serverName !== undefined) {
    return entry.serverName === serverName
  }

  if (entry.serverCommand !== undefined) {
    const serverCommand = config ? getServerCommandArray(config) : null
    return serverCommand
      ? commandArraysMatch(entry.serverCommand, serverCommand)
      : false
  }

  if (entry.serverUrl !== undefined) {
    const serverUrl = config ? getServerUrl(config) : null
    return serverUrl ? urlMatchesPattern(serverUrl, entry.serverUrl) : false
  }

  return false
}

export function isMcpServerDenied(input: {
  serverName: string
  config?: McpServerPolicyConfig
  policy: McpServerPolicy
}): boolean {
  return (input.policy.deniedMcpServers ?? []).some(entry =>
    matchesEntry(input.serverName, input.config, entry),
  )
}

export function isMcpServerAllowedByPolicy(input: {
  serverName: string
  config?: McpServerPolicyConfig
  policy: McpServerPolicy
}): boolean {
  if (isMcpServerDenied(input)) return false

  const allowed = input.policy.allowedMcpServers
  if (allowed === undefined) return true
  if (allowed.length === 0) return false

  const hasCommandEntries = allowed.some(
    entry => entry.serverCommand !== undefined,
  )
  const hasUrlEntries = allowed.some(entry => entry.serverUrl !== undefined)
  const serverCommand = input.config
    ? getServerCommandArray(input.config)
    : null
  const serverUrl = input.config ? getServerUrl(input.config) : null

  if (serverCommand && hasCommandEntries) {
    return allowed.some(
      entry =>
        entry.serverCommand !== undefined &&
        commandArraysMatch(entry.serverCommand, serverCommand),
    )
  }

  if (serverCommand && !hasCommandEntries) {
    return allowed.some(
      entry =>
        entry.serverName !== undefined && entry.serverName === input.serverName,
    )
  }

  if (serverUrl && hasUrlEntries) {
    return allowed.some(
      entry =>
        entry.serverUrl !== undefined &&
        urlMatchesPattern(serverUrl, entry.serverUrl),
    )
  }

  return allowed.some(
    entry =>
      entry.serverName !== undefined && entry.serverName === input.serverName,
  )
}
