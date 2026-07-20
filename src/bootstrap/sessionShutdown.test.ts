import { expect, test } from 'bun:test'
import {
  isSessionShuttingDown,
  requestGracefulShutdown,
  resetSessionShutdownPort,
} from './sessionShutdown.js'

test('preserves the synchronous process fallback before full composition', () => {
  const previousExitCode = process.exitCode

  try {
    resetSessionShutdownPort()
    requestGracefulShutdown(0, 'other')

    expect(process.exitCode).toBe(0)
    expect(isSessionShuttingDown()).toBe(false)
  } finally {
    process.exitCode = previousExitCode
    resetSessionShutdownPort()
  }
})
