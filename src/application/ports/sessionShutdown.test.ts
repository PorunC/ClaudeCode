import { describe, expect, test } from 'bun:test'
import { createSessionShutdownRegistry } from './sessionShutdown.js'

describe('session shutdown port', () => {
  test('isolates the registry and restores its caller-owned fallback', () => {
    const calls: Array<[number | undefined, string | undefined]> = []
    const fallbackCalls: Array<[number | undefined, string | undefined]> = []
    const registry = createSessionShutdownRegistry({
      requestGracefulShutdown: (exitCode, reason) => {
        fallbackCalls.push([exitCode, reason])
      },
      isShuttingDown: () => false,
    })

    registry.setSessionShutdownPort({
      requestGracefulShutdown: (exitCode, reason) => {
        calls.push([exitCode, reason])
      },
      isShuttingDown: () => true,
    })

    registry.requestGracefulShutdown(1, 'other')

    expect(calls).toEqual([[1, 'other']])
    expect(registry.isSessionShuttingDown()).toBe(true)

    registry.resetSessionShutdownPort()
    registry.requestGracefulShutdown(undefined, 'fallback')
    expect(fallbackCalls).toEqual([[undefined, 'fallback']])
    expect(registry.isSessionShuttingDown()).toBe(false)
  })
})
