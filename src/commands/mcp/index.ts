import type { Command, LocalJSXCommandModule } from '../../types/command.js'

export type McpCommandLoader = () => Promise<LocalJSXCommandModule>

const compatibilityMcpCommandLoader: McpCommandLoader = () =>
  import('./mcp.js')

let loadMcpCommand: McpCommandLoader = compatibilityMcpCommandLoader

/** Compose the lazy MCP UI without coupling the registry to it. */
export function configureMcpCommandLoader(loader: McpCommandLoader): void {
  loadMcpCommand = loader
}

const mcp = {
  type: 'local-jsx',
  name: 'mcp',
  description: 'Manage MCP servers',
  immediate: true,
  argumentHint: '[enable|disable [server-name]]',
  load: () => loadMcpCommand(),
} satisfies Command

export default mcp
