import type { Client } from '@modelcontextprotocol/sdk/client/index.js'

/** Notify an IDE extension after its MCP connection is established. */
export async function notifyIdeConnected(client: Client): Promise<void> {
  await client.notification({
    method: 'ide_connected',
    params: {
      pid: process.pid,
    },
  })
}
