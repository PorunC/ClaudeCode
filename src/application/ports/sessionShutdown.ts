/** Runtime controls needed by session persistence before remote writes. */
export type SessionShutdownPort = {
  requestGracefulShutdown(exitCode?: number, reason?: string): void
  isShuttingDown(): boolean
}

const defaultPort: SessionShutdownPort = {
  requestGracefulShutdown: (exitCode = 0) => {
    // Preserve the synchronous exit-code contract when composition has not
    // installed the full shutdown coordinator yet.
    process.exitCode = exitCode
  },
  isShuttingDown: () => false,
}

let port: SessionShutdownPort = defaultPort

/** Install the process-level shutdown implementation during Bootstrap. */
export function setSessionShutdownPort(nextPort: SessionShutdownPort): void {
  port = nextPort
}

export function requestGracefulShutdown(
  exitCode?: number,
  reason?: string,
): void {
  port.requestGracefulShutdown(exitCode, reason)
}

export function isSessionShuttingDown(): boolean {
  return port.isShuttingDown()
}

export function resetSessionShutdownPort(): void {
  port = defaultPort
}
