import { describe, expect, test } from 'bun:test'
import {
  isSessionShuttingDown,
  requestGracefulShutdown,
  resetSessionShutdownPort,
  setSessionShutdownPort,
} from './sessionShutdown.js'

describe('session shutdown port', () => {
  test('delegates shutdown operations to the composed provider', () => {
    const calls: Array<[number | undefined, string | undefined]> = []
    setSessionShutdownPort({
      requestGracefulShutdown: (exitCode, reason) => {
        calls.push([exitCode, reason])
      },
      isShuttingDown: () => true,
    })

    requestGracefulShutdown(1, 'other')

    expect(calls).toEqual([[1, 'other']])
    expect(isSessionShuttingDown()).toBe(true)

    resetSessionShutdownPort()
    expect(isSessionShuttingDown()).toBe(false)
  })
})
