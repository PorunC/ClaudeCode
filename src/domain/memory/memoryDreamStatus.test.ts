import { describe, expect, test } from 'bun:test'
import {
  deriveMemoryDreamStatus,
  hasRunningDreamTask,
} from './memoryDreamStatus.js'

describe('memory dream status domain model', () => {
  test('finds only running dream tasks', () => {
    expect(hasRunningDreamTask({})).toBe(false)
    expect(
      hasRunningDreamTask({
        completedDream: { type: 'dream', status: 'completed' },
        runningAgent: { type: 'local_agent', status: 'running' },
      }),
    ).toBe(false)
    expect(
      hasRunningDreamTask({
        completedDream: { type: 'dream', status: 'completed' },
        runningDream: { type: 'dream', status: 'running' },
      }),
    ).toBe(true)
  })

  test('gives live task state precedence over persisted state', () => {
    expect(
      deriveMemoryDreamStatus({
        isRunning: true,
        lastConsolidatedAt: null,
      }),
    ).toEqual({ kind: 'running' })
    expect(
      deriveMemoryDreamStatus({
        isRunning: true,
        lastConsolidatedAt: 123,
      }),
    ).toEqual({ kind: 'running' })
  })

  test('distinguishes loading, never run, and a completed run', () => {
    expect(
      deriveMemoryDreamStatus({
        isRunning: false,
        lastConsolidatedAt: null,
      }),
    ).toEqual({ kind: 'loading' })
    expect(
      deriveMemoryDreamStatus({
        isRunning: false,
        lastConsolidatedAt: 0,
      }),
    ).toEqual({ kind: 'never' })
    expect(
      deriveMemoryDreamStatus({
        isRunning: false,
        lastConsolidatedAt: 123,
      }),
    ).toEqual({ kind: 'last-ran', timestamp: 123 })
  })
})
