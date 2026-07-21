import { callIdeRpc as callIdeRpcClient } from '../../services/mcp/client.js'
import type { ConnectedMCPServer } from '../../services/mcp/types.js'

export type IdeRpcCaller<Client> = (
  toolName: string,
  args: Record<string, unknown>,
  client: Client,
) => Promise<unknown>

export function createCloseAllIdeDiffTabs<Client>(
  callRpc: IdeRpcCaller<Client>,
): (client: Client) => Promise<void> {
  return async function closeAllIdeDiffTabs(client) {
    await callRpc('closeAllDiffTabs', {}, client)
  }
}

export const callIdeRpc = callIdeRpcClient
export const closeAllIdeDiffTabs =
  createCloseAllIdeDiffTabs<ConnectedMCPServer>(callIdeRpc)
