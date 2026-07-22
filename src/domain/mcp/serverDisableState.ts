import {
  excludeCommandsByServer,
  excludeToolsByServer,
} from '../../shared/mcp/filters.js'

type NamedClient = {
  name: string
}

type NamedTool = {
  name: string
}

type NamedCommand = {
  name: string
}

export type McpServerDisableState<Client, Tool, Command, Resource> = {
  readonly clients: readonly Client[]
  readonly tools: readonly Tool[]
  readonly commands: readonly Command[]
  readonly resources: Readonly<Record<string, readonly Resource[]>>
}

/** Project a disabled server into the application-visible MCP state. */
export function projectDisabledMcpServerState<
  Client extends NamedClient,
  Tool extends NamedTool,
  Command extends NamedCommand,
  Resource,
  Config,
  State extends McpServerDisableState<Client, Tool, Command, Resource>,
>(
  state: State,
  serverName: string,
  config: Config,
): State {
  const resources = {
    ...state.resources,
  } as Record<string, readonly Resource[]>
  delete resources[serverName]

  return {
    ...state,
    clients: state.clients.map(client =>
      client.name === serverName
        ? { name: serverName, type: 'disabled' as const, config }
        : client,
    ),
    tools: excludeToolsByServer(state.tools, serverName),
    commands: excludeCommandsByServer(state.commands, serverName),
    resources,
  }
}
