import { describe, expect, test } from 'bun:test'
import {
  getAutoModeUnavailableReason,
  isAutoModeGateEnabled,
  prepareContextForPlanMode,
  shouldPlanUseAutoMode,
  transitionPermissionMode,
  transitionPlanAutoMode,
  type PermissionModeTransitionDependencies,
} from './permissionModeTransitions.js'

type TestContext = {
  mode: string
  prePlanMode?: string
  transform?: string
}

function createDependencies(
  events: string[],
  overrides: Partial<
    PermissionModeTransitionDependencies<TestContext>
  > = {},
): PermissionModeTransitionDependencies<TestContext> {
  return {
    isClassifierFeatureEnabled: () => true,
    handlePlanModeTransition: (from, to) =>
      events.push(`plan:${from}:${to}`),
    handleAutoModeTransition: (from, to) =>
      events.push(`auto:${from}:${to}`),
    markExitedPlanMode: () => events.push('exited-plan'),
    isAutoModeActive: () => false,
    isAutoModeGateEnabled: () => true,
    setAutoModeActive: active => events.push(`active:${active}`),
    markAutoModeExitAttachment: needed =>
      events.push(`attachment:${needed}`),
    stripDangerousPermissions: context => {
      events.push('strip')
      return { ...context, transform: 'stripped' }
    },
    restoreDangerousPermissions: context => {
      events.push('restore')
      return { ...context, transform: 'restored' }
    },
    shouldPlanUseAutoMode: () => false,
    logDebug: message => events.push(`log:${message}`),
    ...overrides,
  }
}

describe('permission mode transition application flow', () => {
  test('short-circuits synchronous auto gate checks in order', () => {
    const calls: string[] = []
    expect(
      isAutoModeGateEnabled({
        isCircuitBroken: () => {
          calls.push('circuit')
          return true
        },
        isDisabledBySettings: () => {
          throw new Error('settings must be skipped')
        },
        isModelSupported: () => {
          throw new Error('model must be skipped')
        },
      }),
    ).toBe(false)
    expect(calls).toEqual(['circuit'])

    expect(
      isAutoModeGateEnabled({
        isCircuitBroken: () => false,
        isDisabledBySettings: () => false,
        isModelSupported: () => true,
      }),
    ).toBe(true)
  })

  test('short-circuits unavailable reason checks by precedence', () => {
    const calls: string[] = []
    expect(
      getAutoModeUnavailableReason({
        isDisabledBySettings: () => {
          calls.push('settings')
          return false
        },
        isCircuitBroken: () => {
          calls.push('circuit')
          return true
        },
        isModelSupported: () => {
          throw new Error('model must be skipped')
        },
      }),
    ).toBe('circuit-breaker')
    expect(calls).toEqual(['settings', 'circuit'])
  })

  test('short-circuits plan auto policy reads', () => {
    expect(
      shouldPlanUseAutoMode({
        hasOptedIn: () => false,
        isAutoModeGateEnabled: () => {
          throw new Error('gate must be skipped')
        },
        useAutoModeDuringPlan: () => {
          throw new Error('setting must be skipped')
        },
      }),
    ).toBe(false)
    expect(
      shouldPlanUseAutoMode({
        hasOptedIn: () => true,
        isAutoModeGateEnabled: () => true,
        useAutoModeDuringPlan: () => true,
      }),
    ).toBe(true)
  })

  test('returns an existing plan context before reading dependencies', () => {
    const context: TestContext = { mode: 'plan' }
    const dependencies = createDependencies([], {
      isClassifierFeatureEnabled: () => {
        throw new Error('feature must be skipped')
      },
    })

    expect(prepareContextForPlanMode(context, dependencies)).toBe(
      context,
    )
  })

  test('preserves every plan entry branch', () => {
    const keepEvents: string[] = []
    expect(
      prepareContextForPlanMode(
        { mode: 'auto' },
        createDependencies(keepEvents, {
          shouldPlanUseAutoMode: () => true,
        }),
      ),
    ).toEqual({ mode: 'auto', prePlanMode: 'auto' })
    expect(keepEvents).toEqual([])

    const deactivateEvents: string[] = []
    expect(
      prepareContextForPlanMode(
        { mode: 'auto' },
        createDependencies(deactivateEvents),
      ),
    ).toEqual({
      mode: 'auto',
      transform: 'restored',
      prePlanMode: 'auto',
    })
    expect(deactivateEvents).toEqual([
      'active:false',
      'attachment:true',
      'restore',
    ])

    const activateEvents: string[] = []
    expect(
      prepareContextForPlanMode(
        { mode: 'default' },
        createDependencies(activateEvents, {
          shouldPlanUseAutoMode: () => true,
        }),
      ),
    ).toEqual({
      mode: 'default',
      transform: 'stripped',
      prePlanMode: 'default',
    })
    expect(activateEvents).toEqual(['active:true', 'strip'])

    const plainEvents: string[] = []
    expect(
      prepareContextForPlanMode(
        { mode: 'bypassPermissions' },
        createDependencies(plainEvents, {
          shouldPlanUseAutoMode: () => true,
        }),
      ),
    ).toEqual({
      mode: 'bypassPermissions',
      prePlanMode: 'bypassPermissions',
    })
    expect(plainEvents).toEqual([
      'log:[prepareContextForPlanMode] plain plan entry, prePlanMode=bypassPermissions',
    ])
  })

  test('keeps same-mode transitions free of side effects', () => {
    const context: TestContext = { mode: 'default' }
    const dependencies = createDependencies([], {
      handlePlanModeTransition: () => {
        throw new Error('must not run')
      },
    })

    expect(
      transitionPermissionMode(
        'default',
        'default',
        context,
        dependencies,
      ),
    ).toBe(context)
  })

  test('activates auto only after the gate and strips permissions', () => {
    const events: string[] = []
    const dependencies = createDependencies(events, {
      isAutoModeGateEnabled: () => {
        events.push('gate')
        return true
      },
      isAutoModeActive: () => {
        throw new Error('non-plan source must not read active state')
      },
    })

    expect(
      transitionPermissionMode(
        'default',
        'auto',
        { mode: 'default' },
        dependencies,
      ),
    ).toEqual({ mode: 'default', transform: 'stripped' })
    expect(events).toEqual([
      'plan:default:auto',
      'auto:default:auto',
      'gate',
      'active:true',
      'strip',
    ])

    expect(() =>
      transitionPermissionMode(
        'default',
        'auto',
        { mode: 'default' },
        createDependencies([], {
          isAutoModeGateEnabled: () => false,
        }),
      ),
    ).toThrow('Cannot transition to auto mode: gate is not enabled')
  })

  test('deactivates plan auto state and clears prePlanMode', () => {
    const events: string[] = []
    const result = transitionPermissionMode(
      'plan',
      'default',
      { mode: 'plan', prePlanMode: 'auto' },
      createDependencies(events, {
        isAutoModeActive: () => true,
      }),
    )

    expect(result).toEqual({
      mode: 'plan',
      prePlanMode: undefined,
      transform: 'restored',
    })
    expect(events).toEqual([
      'plan:plan:default',
      'auto:plan:default',
      'exited-plan',
      'active:false',
      'attachment:true',
      'restore',
    ])
  })

  test('reconciles restrip, activation, and deactivation in plan mode', () => {
    const restripEvents: string[] = []
    expect(
      transitionPlanAutoMode(
        { mode: 'plan', prePlanMode: 'default' },
        createDependencies(restripEvents, {
          shouldPlanUseAutoMode: () => true,
          isAutoModeActive: () => true,
        }),
      ).transform,
    ).toBe('stripped')
    expect(restripEvents).toEqual(['strip'])

    const activateEvents: string[] = []
    transitionPlanAutoMode(
      { mode: 'plan', prePlanMode: 'default' },
      createDependencies(activateEvents, {
        shouldPlanUseAutoMode: () => true,
      }),
    )
    expect(activateEvents).toEqual([
      'active:true',
      'attachment:false',
      'strip',
    ])

    const deactivateEvents: string[] = []
    transitionPlanAutoMode(
      { mode: 'plan', prePlanMode: 'auto' },
      createDependencies(deactivateEvents, {
        shouldPlanUseAutoMode: () => false,
        isAutoModeActive: () => true,
      }),
    )
    expect(deactivateEvents).toEqual([
      'active:false',
      'attachment:true',
      'restore',
    ])
  })

  test('skips plan reconciliation before policy and state reads', () => {
    const context: TestContext = {
      mode: 'plan',
      prePlanMode: 'bypassPermissions',
    }
    const dependencies = createDependencies([], {
      shouldPlanUseAutoMode: () => {
        throw new Error('policy must be skipped')
      },
      isAutoModeActive: () => {
        throw new Error('state must be skipped')
      },
    })

    expect(transitionPlanAutoMode(context, dependencies)).toBe(context)
  })
})
