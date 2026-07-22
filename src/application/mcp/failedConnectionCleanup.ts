export type CleanupFailedMcpConnectionOptions = {
  closeInProcessServer?: () => void
  closeTransport: () => void
  getStderrOutput?: () => string
  logStderr?: (message: string) => void
}

/** Tear down a failed MCP attempt while keeping SDK/process operations injected. */
export function cleanupFailedMcpConnection(
  options: CleanupFailedMcpConnectionOptions,
): void {
  options.closeInProcessServer?.()
  options.closeTransport()

  const stderrOutput = options.getStderrOutput?.()
  if (stderrOutput) {
    options.logStderr?.(`Server stderr: ${stderrOutput}`)
  }
}
