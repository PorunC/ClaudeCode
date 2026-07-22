import { commandBelongsToServer } from '../../shared/mcp/filters.js'
import { getMcpPrefix } from '../../shared/mcp/names.js'

type NamedClient = {
  name: string
}

type NamedTool = {
  name?: string
}

type NamedCommand = {
  name: string
}

export type McpReconnectProjection<
  Client,
  Tool,
  Command,
  Resource,
> = {
  client: Client
  tools: readonly Tool[]
  commands: readonly Command[]
  resources?: readonly Resource[]
}

export type McpReconnectAppState<
  Client,
  Tool,
  Command,
  Resource,
> = {
  readonly clients: readonly Client[]
  readonly tools: readonly Tool[]
  readonly commands: readonly Command[]
  readonly resources: Readonly<Record<string, readonly Resource[]>>
}

export type McpReconnectDynamicState<Client, Tool> = {
  readonly clients: readonly Client[]
  readonly tools: readonly Tool[]
}

export type McpReconnectDynamicProjection<Client, Tool> = {
  client: Client
  tools: readonly Tool[]
}

/** Project one reconnect result into the application-visible MCP state. */
export function projectMcpReconnectAppState<
  Client extends NamedClient,
  Tool extends NamedTool,
  Command extends NamedCommand,
  Resource,
  State extends McpReconnectAppState<Client, Tool, Command, Resource>,
>(
  state: State,
  serverName: string,
  result: McpReconnectProjection<Client, Tool, Command, Resource>,
): State {
  const prefix = getMcpPrefix(serverName)
  const resources = {
    ...state.resources,
  } as Record<string, readonly Resource[]>

  if (result.resources && result.resources.length > 0) {
    resources[serverName] = result.resources
  } else {
    delete resources[serverName]
  }

  return {
    ...state,
    clients: state.clients.map(client =>
      client.name === serverName ? result.client : client,
    ),
    tools: [
      ...state.tools.filter(tool => !tool.name?.startsWith(prefix)),
      ...result.tools,
    ],
    commands: [
      ...state.commands.filter(
        command => !commandBelongsToServer(command, serverName),
      ),
      ...result.commands,
    ],
    resources,
  }
}

/** Project one reconnect result into the headless dynamic MCP tool pool. */
export function projectMcpReconnectDynamicState<
  Client extends NamedClient,
  Tool extends NamedTool,
  State extends McpReconnectDynamicState<Client, Tool>,
>(
  state: State,
  serverName: string,
  result: McpReconnectDynamicProjection<Client, Tool>,
): State {
  const prefix = getMcpPrefix(serverName)

  return {
    ...state,
    clients: [
      ...state.clients.filter(client => client.name !== serverName),
      result.client,
    ],
    tools: [
      ...state.tools.filter(tool => !tool.name?.startsWith(prefix)),
      ...result.tools,
    ],
  }
}
