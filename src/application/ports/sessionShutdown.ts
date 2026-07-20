/** Runtime controls needed by session persistence before remote writes. */
export type SessionShutdownPort = {
  requestGracefulShutdown(exitCode?: number, reason?: string): void
  isShuttingDown(): boolean
}

export type SessionShutdownRegistry = {
  setSessionShutdownPort(nextPort: SessionShutdownPort): void
  requestGracefulShutdown(exitCode?: number, reason?: string): void
  isSessionShuttingDown(): boolean
  resetSessionShutdownPort(): void
}

/** Create an isolated shutdown-port registry around a caller-owned fallback. */
export function createSessionShutdownRegistry(
  defaultPort: SessionShutdownPort,
): SessionShutdownRegistry {
  let port = defaultPort

  return {
    setSessionShutdownPort(nextPort) {
      port = nextPort
    },

    requestGracefulShutdown(exitCode, reason) {
      port.requestGracefulShutdown(exitCode, reason)
    },

    isSessionShuttingDown() {
      return port.isShuttingDown()
    },

    resetSessionShutdownPort() {
      port = defaultPort
    },
  }
}
