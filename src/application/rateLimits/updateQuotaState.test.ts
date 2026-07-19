import { describe, expect, test } from 'bun:test'
import type {
  ClaudeAILimits,
  RawUtilization,
} from '../../domain/rateLimits/model.js'
import {
  type InterpretedQuotaHeaders,
  type QuotaStateUpdateDependencies,
  updateQuotaStateFromError,
  updateQuotaStateFromHeaders,
} from './updateQuotaState.js'

type TestDependencies = QuotaStateUpdateDependencies<string>

const allowedLimits: ClaudeAILimits = {
  status: 'allowed',
  unifiedRateLimitFallbackAvailable: false,
  isUsingOverage: false,
}

function createHarness(overrides: {
  shouldProcess?: boolean
  currentLimits?: ClaudeAILimits
  interpreted?: InterpretedQuotaHeaders
  equal?: boolean
} = {}): {
  dependencies: TestDependencies
  events: string[]
  published: ClaudeAILimits[]
  rawUpdates: RawUtilization[]
  failures: unknown[]
} {
  const events: string[] = []
  const published: ClaudeAILimits[] = []
  const rawUpdates: RawUtilization[] = []
  const failures: unknown[] = []
  const currentLimits = overrides.currentLimits ?? allowedLimits
  const interpreted = overrides.interpreted ?? {
    limits: {
      status: 'allowed_warning',
      unifiedRateLimitFallbackAvailable: true,
    },
    rawUtilization: {
      five_hour: { utilization: 0.8, resets_at: 500 },
    },
    cachedExtraUsageDisabledReason: 'org_level_disabled',
  }

  return {
    events,
    published,
    rawUpdates,
    failures,
    dependencies: {
      shouldProcessRateLimits: () => {
        events.push('should-process')
        return overrides.shouldProcess ?? true
      },
      interpretHeaders: headers => {
        events.push(`interpret:${headers}`)
        return interpreted
      },
      getCurrentLimits: () => {
        events.push('current')
        return currentLimits
      },
      setRawUtilization: utilization => {
        events.push('raw')
        rawUpdates.push(utilization)
      },
      cacheExtraUsageDisabledReason: reason => {
        events.push(`cache:${reason}`)
      },
      areLimitsEqual: () => {
        events.push('equal')
        return overrides.equal ?? false
      },
      publishLimits: limits => {
        events.push(`publish:${limits.status}`)
        published.push(limits)
      },
      reportFailure: error => {
        events.push('report')
        failures.push(error)
      },
    },
  }
}

describe('quota state update application flow', () => {
  test('clears raw state and publishes defaults when processing turns off', () => {
    const harness = createHarness({
      shouldProcess: false,
      currentLimits: {
        status: 'rejected',
        resetsAt: 500,
        unifiedRateLimitFallbackAvailable: true,
        isUsingOverage: true,
      },
    })

    updateQuotaStateFromHeaders(harness.dependencies, 'headers')

    expect(harness.events).toEqual([
      'should-process',
      'raw',
      'current',
      'publish:allowed',
    ])
    expect(harness.rawUpdates).toEqual([{}])
    expect(harness.published).toEqual([allowedLimits])
  })

  test('preserves the narrow legacy reset condition for an allowed state', () => {
    const harness = createHarness({
      shouldProcess: false,
      currentLimits: {
        ...allowedLimits,
        isUsingOverage: true,
      },
    })

    updateQuotaStateFromHeaders(harness.dependencies, 'headers')
    expect(harness.events).toEqual(['should-process', 'raw', 'current'])
    expect(harness.published).toEqual([])
  })

  test('applies interpreted headers before comparing and publishing limits', () => {
    const harness = createHarness()
    updateQuotaStateFromHeaders(harness.dependencies, 'headers')

    expect(harness.events).toEqual([
      'should-process',
      'interpret:headers',
      'raw',
      'cache:org_level_disabled',
      'current',
      'equal',
      'publish:allowed_warning',
    ])
    expect(harness.rawUpdates).toEqual([
      { five_hour: { utilization: 0.8, resets_at: 500 } },
    ])
  })

  test('does not publish an unchanged interpreted state', () => {
    const harness = createHarness({ equal: true })
    updateQuotaStateFromHeaders(harness.dependencies, 'headers')
    expect(harness.published).toEqual([])
    expect(harness.events.at(-1)).toBe('equal')
  })

  test('short-circuits non-processable and non-429 errors before state reads', () => {
    const disabled = createHarness({ shouldProcess: false })
    updateQuotaStateFromError(disabled.dependencies, { status: 429 })
    expect(disabled.events).toEqual(['should-process'])

    const notRateLimited = createHarness()
    updateQuotaStateFromError(notRateLimited.dependencies, { status: 500 })
    expect(notRateLimited.events).toEqual(['should-process'])
  })

  test('copies current state and forces rejected for headerless 429 errors', () => {
    const harness = createHarness({
      currentLimits: {
        status: 'allowed_warning',
        resetsAt: 500,
        unifiedRateLimitFallbackAvailable: true,
      },
    })
    updateQuotaStateFromError(harness.dependencies, { status: 429 })

    expect(harness.events).toEqual([
      'should-process',
      'current',
      'current',
      'equal',
      'publish:rejected',
    ])
    expect(harness.published).toEqual([
      {
        status: 'rejected',
        resetsAt: 500,
        unifiedRateLimitFallbackAvailable: true,
      },
    ])
  })

  test('interprets error headers then forces their derived state to rejected', () => {
    const harness = createHarness()
    updateQuotaStateFromError(harness.dependencies, {
      status: 429,
      headers: 'error-headers',
    })

    expect(harness.events).toEqual([
      'should-process',
      'current',
      'interpret:error-headers',
      'raw',
      'cache:org_level_disabled',
      'current',
      'equal',
      'publish:rejected',
    ])
    expect(harness.published[0]?.status).toBe('rejected')
  })

  test('reports error-path failures but leaves normal header failures visible', () => {
    const failure = new Error('parse failed')
    const errorHarness = createHarness()
    errorHarness.dependencies.interpretHeaders = () => {
      throw failure
    }
    updateQuotaStateFromError(errorHarness.dependencies, {
      status: 429,
      headers: 'headers',
    })
    expect(errorHarness.failures).toEqual([failure])

    const headerHarness = createHarness()
    headerHarness.dependencies.interpretHeaders = () => {
      throw failure
    }
    expect(() =>
      updateQuotaStateFromHeaders(headerHarness.dependencies, 'headers'),
    ).toThrow(failure)
    expect(headerHarness.failures).toEqual([])
  })
})
