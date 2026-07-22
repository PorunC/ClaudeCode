export type McpCleanupClient = {
  close(): Promise<void>
}

export type McpCleanupServer = {
  close(): Promise<void>
}

export type CleanupMcpConnectionOptions = {
  client: McpCleanupClient
  inProcessServer?: McpCleanupServer
  detachStderr?: () => void
  terminateStdioProcess?: () => Promise<boolean>
  log: (message: string) => void
}

async function closeMcpClient(
  client: McpCleanupClient,
  log: (message: string) => void,
): Promise<void> {
  try {
    await client.close()
  } catch (error) {
    log(`Error closing client: ${error}`)
  }
}

/** Run MCP connection cleanup while keeping process and SDK operations injected. */
export async function cleanupMcpConnection(
  options: CleanupMcpConnectionOptions,
): Promise<void> {
  // In-process servers have no child process or stderr listener to detach.
  if (options.inProcessServer) {
    try {
      await options.inProcessServer.close()
    } catch (error) {
      options.log(`Error closing in-process server: ${error}`)
    }
    await closeMcpClient(options.client, options.log)
    return
  }

  options.detachStderr?.()

  if (options.terminateStdioProcess) {
    try {
      const shouldContinueCleanup = await options.terminateStdioProcess()
      if (!shouldContinueCleanup) return
    } catch (error) {
      options.log(`Error terminating process: ${error}`)
    }
  }

  await closeMcpClient(options.client, options.log)
}
