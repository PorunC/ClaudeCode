import type { McpSdkMessageTargetsPort } from '../../application/mcp/forwardMcpSdkMessage.js'
import type { MCPServerConnection } from '../../services/mcp/types.js'
import type { JSONRPCMessage } from '@modelcontextprotocol/sdk/types.js'

/** Build the SDK MCP transport adapter used by control-message dispatch. */
export function createMcpSdkMessageTargetsPort(
  getClients: () => readonly MCPServerConnection[],
): McpSdkMessageTargetsPort<unknown> {
  return {
    getTargets: () =>
      getClients().map(client => {
        const transport =
          client.type === 'connected' ? client.client?.transport : undefined
        return {
          name: client.name,
          canDispatch: Boolean(transport?.onmessage),
          dispatch(message: unknown) {
            transport?.onmessage?.(message as JSONRPCMessage)
          },
        }
      }),
  }
}
