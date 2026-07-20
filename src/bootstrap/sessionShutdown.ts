import {
  createSessionShutdownRegistry,
  type SessionShutdownPort,
} from '../application/ports/sessionShutdown.js'

const processFallback: SessionShutdownPort = {
  requestGracefulShutdown: (exitCode = 0) => {
    // Preserve the synchronous exit-code contract until init installs the
    // full graceful-shutdown coordinator.
    process.exitCode = exitCode
  },
  isShuttingDown: () => false,
}

const registry = createSessionShutdownRegistry(processFallback)

export const setSessionShutdownPort = registry.setSessionShutdownPort
export const requestGracefulShutdown = registry.requestGracefulShutdown
export const isSessionShuttingDown = registry.isSessionShuttingDown
export const resetSessionShutdownPort = registry.resetSessionShutdownPort
