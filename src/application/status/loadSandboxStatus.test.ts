import { describe, expect, test } from 'bun:test'
import { createLoadSandboxStatusUseCase } from './loadSandboxStatus.js'

describe('sandbox status application loading', () => {
  test('does not read sandbox state while composing the use case', () => {
    let calls = 0

    createLoadSandboxStatusUseCase({
      isSandboxingEnabled: () => {
        calls += 1
        return true
      },
    })

    expect(calls).toBe(0)
  })

  test('reads enabled and disabled sandbox snapshots', () => {
    for (const isSandboxed of [true, false]) {
      let calls = 0
      const loadSandboxStatus = createLoadSandboxStatusUseCase({
        isSandboxingEnabled: () => {
          calls += 1
          return isSandboxed
        },
      })

      expect(loadSandboxStatus()).toEqual({ isSandboxed })
      expect(calls).toBe(1)
    }
  })

  test('preserves sandbox reader failures', () => {
    const failure = new Error('sandbox status failed')
    const loadSandboxStatus = createLoadSandboxStatusUseCase({
      isSandboxingEnabled: () => {
        throw failure
      },
    })

    expect(() => loadSandboxStatus()).toThrow(failure)
  })
})
