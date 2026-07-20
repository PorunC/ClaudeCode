import type { Command, LocalJSXCommandModule } from '../../types/command.js'

export type McpCommandLoader = () => Promise<LocalJSXCommandModule>

let loadMcpCommand: McpCommandLoader | undefined

/** Compose the lazy MCP UI without coupling the registry to it. */
export function configureMcpCommandLoader(loader: McpCommandLoader): void {
  loadMcpCommand = loader
}

async function loadConfiguredMcpCommand(): Promise<LocalJSXCommandModule> {
  if (!loadMcpCommand) {
    throw new Error('MCP command runtime was not configured')
  }
  return loadMcpCommand()
}

const mcp = {
  type: 'local-jsx',
  name: 'mcp',
  description: 'Manage MCP servers',
  immediate: true,
  argumentHint: '[enable|disable [server-name]]',
  load: loadConfiguredMcpCommand,
} satisfies Command

export default mcp
