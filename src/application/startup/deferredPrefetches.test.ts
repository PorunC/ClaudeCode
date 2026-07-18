import { describe, expect, test } from 'bun:test'
import {
  type DeferredPrefetchDependencies,
  startDeferredPrefetches,
} from './deferredPrefetches.js'

function createDependencies(
  calls: string[],
  overrides: Partial<DeferredPrefetchDependencies> = {},
): DeferredPrefetchDependencies {
  const record = (name: string) => () => {
    calls.push(name)
  }
  return {
    shouldSkipForFirstRender: () => false,
    isBareMode: () => false,
    initUser: record('user'),
    getUserContext: record('user-context'),
    prefetchSystemContextIfSafe: record('system-context'),
    getRelevantTips: record('tips'),
    shouldPrefetchBedrock: () => false,
    prefetchBedrock: record('bedrock'),
    shouldPrefetchVertex: () => false,
    prefetchVertex: record('vertex'),
    countFiles: record('files'),
    initializeAnalyticsGates: record('analytics'),
    prefetchOfficialMcpUrls: record('mcp'),
    refreshModelCapabilities: record('models'),
    initializeSettingsChangeDetector: record('settings'),
    initializeSkillChangeDetector: record('skills'),
    isAntBuild: false,
    startEventLoopStallDetector: record('stall-detector'),
    ...overrides,
  }
}

describe('deferred startup prefetch orchestration', () => {
  test('skips all work for first-render benchmarks and bare mode', () => {
    const firstRenderCalls: string[] = []
    startDeferredPrefetches(
      createDependencies(firstRenderCalls, {
        shouldSkipForFirstRender: () => true,
      }),
    )
    expect(firstRenderCalls).toEqual([])

    const bareCalls: string[] = []
    startDeferredPrefetches(
      createDependencies(bareCalls, { isBareMode: () => true }),
    )
    expect(bareCalls).toEqual([])
  })

  test('preserves prefetch order and conditional adapters', () => {
    const calls: string[] = []
    startDeferredPrefetches(
      createDependencies(calls, {
        shouldPrefetchBedrock: () => true,
        shouldPrefetchVertex: () => true,
        isAntBuild: true,
      }),
    )

    expect(calls).toEqual([
      'user',
      'user-context',
      'system-context',
      'tips',
      'bedrock',
      'vertex',
      'files',
      'analytics',
      'mcp',
      'models',
      'settings',
      'skills',
      'stall-detector',
    ])
  })
})
