import { getMcpPrefix, mcpInfoFromString } from './names.js'

/** Minimal shape needed by MCP tool-name filtering rules. */
export type McpNamedTool = {
  name: string
  isMcp?: boolean
}

/** Minimal shape needed by MCP command filtering rules. */
export type McpNamedCommand = {
  name: string
  isMcp?: boolean
  type?: string
  loadedFrom?: string
}

/** Minimal shape needed by MCP resource filtering rules. */
export type McpNamedResource = {
  server: string
}

/** Return tools whose wire names belong to the given MCP server. */
export function filterToolsByServer<T extends McpNamedTool>(
  tools: readonly T[],
  serverName: string,
): T[] {
  const prefix = getMcpPrefix(serverName)
  return tools.filter(tool => tool.name.startsWith(prefix))
}

/**
 * True when a command belongs to the given MCP server.
 *
 * MCP prompts use `mcp__<server>__<prompt>` names while MCP skills use
 * `<server>:<skill>` names. Both shapes share the same command collection.
 */
export function commandBelongsToServer(
  command: Pick<McpNamedCommand, 'name'>,
  serverName: string,
): boolean {
  const name = command.name
  const prefix = getMcpPrefix(serverName)
  const normalizedServer = prefix.slice('mcp__'.length, -2)
  return name.startsWith(prefix) || name.startsWith(`${normalizedServer}:`)
}

/** Return commands whose names belong to the given MCP server. */
export function filterCommandsByServer<T extends McpNamedCommand>(
  commands: readonly T[],
  serverName: string,
): T[] {
  return commands.filter(command => commandBelongsToServer(command, serverName))
}

/**
 * Return MCP prompts for a server, excluding MCP skills from the capability
 * count. Skills are marked with `loadedFrom === 'mcp'`.
 */
export function filterMcpPromptsByServer<T extends McpNamedCommand>(
  commands: readonly T[],
  serverName: string,
): T[] {
  return commands.filter(
    command =>
      commandBelongsToServer(command, serverName) &&
      !(command.type === 'prompt' && command.loadedFrom === 'mcp'),
  )
}

/** Return resources belonging to the given MCP server. */
export function filterResourcesByServer<T extends McpNamedResource>(
  resources: readonly T[],
  serverName: string,
): T[] {
  return resources.filter(resource => resource.server === serverName)
}

/** Remove tools belonging to the given MCP server. */
export function excludeToolsByServer<T extends McpNamedTool>(
  tools: readonly T[],
  serverName: string,
): T[] {
  const prefix = getMcpPrefix(serverName)
  return tools.filter(tool => !tool.name.startsWith(prefix))
}

/** Remove commands belonging to the given MCP server. */
export function excludeCommandsByServer<T extends McpNamedCommand>(
  commands: readonly T[],
  serverName: string,
): T[] {
  return commands.filter(command => !commandBelongsToServer(command, serverName))
}

/** Remove one server's resources without mutating the input map. */
export function excludeResourcesByServer<T extends McpNamedResource>(
  resources: Record<string, T[]>,
  serverName: string,
): Record<string, T[]> {
  const result = { ...resources }
  delete result[serverName]
  return result
}

/** Check whether a fully-qualified tool name belongs to an MCP server. */
export function isToolFromMcpServer(
  toolName: string,
  serverName: string,
): boolean {
  return mcpInfoFromString(toolName)?.serverName === serverName
}

/** Check whether a tool is an MCP tool. */
export function isMcpTool(tool: McpNamedTool): boolean {
  return tool.name.startsWith('mcp__') || tool.isMcp === true
}

/** Check whether a command is an MCP command. */
export function isMcpCommand(command: McpNamedCommand): boolean {
  return command.name.startsWith('mcp__') || command.isMcp === true
}
