import { filterToolsByServer } from '../../shared/mcp/filters.js'

type StatusConfig = {
  type?: string
  scope?: string
  pluginSource?: string
  url?: string
  headers?: Record<string, string>
  oauth?: object
  command?: string
  args?: string[]
  id?: string
}

type StatusConnection = {
  name: string
  config: StatusConfig
  type: 'connected' | 'failed' | 'needs-auth' | 'pending' | 'disabled'
  serverInfo?: {
    name: string
    version: string
  }
  error?: string
  capabilities?: {
    experimental?: Record<string, unknown>
  }
}

type StatusTool = {
  name: string
  mcpInfo?: {
    toolName?: string
  }
  isReadOnly: (input: object) => boolean
  isDestructive?: (input: object) => boolean
  isOpenWorld?: (input: object) => boolean
}

export type McpServerStatusTool = {
  name: string
  annotations: {
    readOnly?: boolean
    destructive?: boolean
    openWorld?: boolean
  }
}

export type McpServerStatusConfig =
  | {
      type: 'sse' | 'http'
      url: string
      headers?: Record<string, string>
      oauth?: object
    }
  | {
      type: 'claudeai-proxy'
      url: string
      id: string
    }
  | {
      type: 'stdio'
      command?: string
      args?: string[]
    }

export type McpServerStatusProjection = {
  name: string
  status: StatusConnection['type']
  serverInfo?: {
    name: string
    version: string
  }
  error?: string
  config?: McpServerStatusConfig
  scope?: string
  tools?: McpServerStatusTool[]
  capabilities?: {
    experimental?: Record<string, unknown>
  }
}

export type McpServerStatusProjectionOptions<
  Connection extends StatusConnection,
  Tool extends StatusTool,
> = {
  appClients: readonly Connection[]
  sdkClients: readonly Connection[]
  dynamicClients: readonly Connection[]
  appTools: readonly Tool[]
  dynamicTools: readonly Tool[]
  channelsFeatureEnabled: boolean
  isChannelCapabilityAllowed: (pluginSource: string | undefined) => boolean
}

function uniqueTools<T extends { name: string }>(tools: readonly T[]): T[] {
  const seen = new Set<string>()
  const unique: T[] = []
  for (const tool of tools) {
    if (seen.has(tool.name)) continue
    seen.add(tool.name)
    unique.push(tool)
  }
  return unique
}

function projectConfig(config: StatusConfig): McpServerStatusConfig | undefined {
  if (config.type === 'sse' || config.type === 'http') {
    return {
      type: config.type,
      url: config.url!,
      headers: config.headers,
      oauth: config.oauth,
    }
  }
  if (config.type === 'claudeai-proxy') {
    return {
      type: 'claudeai-proxy',
      url: config.url!,
      id: config.id!,
    }
  }
  if (config.type === 'stdio' || config.type === undefined) {
    return {
      type: 'stdio',
      command: config.command,
      args: config.args,
    }
  }
  return undefined
}

function projectTool(tool: StatusTool): McpServerStatusTool {
  const input = {}
  return {
    name: tool.mcpInfo?.toolName ?? tool.name,
    annotations: {
      readOnly: tool.isReadOnly(input) || undefined,
      destructive: tool.isDestructive?.(input) || undefined,
      openWorld: tool.isOpenWorld?.(input) || undefined,
    },
  }
}

function projectCapabilities(
  connection: StatusConnection,
  options: Pick<
    McpServerStatusProjectionOptions<StatusConnection, StatusTool>,
    'channelsFeatureEnabled' | 'isChannelCapabilityAllowed'
  >,
): McpServerStatusProjection['capabilities'] {
  if (
    !options.channelsFeatureEnabled ||
    connection.type !== 'connected' ||
    !connection.capabilities?.experimental
  ) {
    return undefined
  }

  const experimental = { ...connection.capabilities.experimental }
  if (
    experimental['claude/channel'] &&
    !options.isChannelCapabilityAllowed(connection.config.pluginSource)
  ) {
    delete experimental['claude/channel']
  }
  return Object.keys(experimental).length > 0
    ? { experimental }
    : undefined
}

/** Project runtime MCP connections and tools into SDK control-response DTOs. */
export function projectMcpServerStatuses<
  Connection extends StatusConnection,
  Tool extends StatusTool,
>(
  options: McpServerStatusProjectionOptions<Connection, Tool>,
): McpServerStatusProjection[] {
  const allTools = uniqueTools([...options.appTools, ...options.dynamicTools])
  const appAndSdkClients = [...options.appClients, ...options.sdkClients]
  const existingNames = new Set(appAndSdkClients.map(client => client.name))
  const clients = [
    ...appAndSdkClients,
    ...options.dynamicClients.filter(client => !existingNames.has(client.name)),
  ]

  return clients.map(connection => ({
    name: connection.name,
    status: connection.type,
    serverInfo:
      connection.type === 'connected' ? connection.serverInfo : undefined,
    error: connection.type === 'failed' ? connection.error : undefined,
    config: projectConfig(connection.config),
    scope: connection.config.scope,
    tools:
      connection.type === 'connected'
        ? filterToolsByServer(allTools, connection.name).map(projectTool)
        : undefined,
    capabilities: projectCapabilities(connection, options),
  }))
}
