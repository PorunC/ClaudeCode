import { describe, expect, test } from 'bun:test'
import {
  exitPlanAutoMode,
  type ExitPlanAutoModeDependencies,
} from './exitPlanAutoMode.js'

function createDependencies(
  events: string[],
  overrides: Partial<ExitPlanAutoModeDependencies> = {},
): ExitPlanAutoModeDependencies {
  return {
    isClassifierFeatureEnabled: () => {
      events.push('classifier-feature')
      return true
    },
    isAutoModeGateEnabled: () => {
      events.push('auto-gate')
      return true
    },
    isAutoModeActive: () => {
      events.push('auto-active')
      return true
    },
    deactivateAutoMode: () => events.push('deactivate-auto'),
    markAutoModeExitAttachment: () => events.push('auto-attachment'),
    ...overrides,
  }
}

function runExit(
  events: string[],
  dependencies: ExitPlanAutoModeDependencies,
  outcome: string,
): boolean {
  return exitPlanAutoMode(dependencies, {
    outcome,
    restorePermissions: () => events.push('restore-permissions'),
  })
}

describe('plan auto-mode exit application flow', () => {
  test('does nothing outside classifier builds', () => {
    const events: string[] = []
    const exited = runExit(
      events,
      createDependencies(events, {
        isClassifierFeatureEnabled: () => {
          events.push('classifier-feature')
          return false
        },
      }),
      'yes-default',
    )

    expect(exited).toBeFalse()
    expect(events).toEqual(['classifier-feature'])
  })

  test('exits active auto without reading its runtime gate for normal approval', () => {
    const events: string[] = []

    expect(
      runExit(events, createDependencies(events), 'yes-accept-edits'),
    ).toBeTrue()
    expect(events).toEqual([
      'classifier-feature',
      'auto-active',
      'deactivate-auto',
      'auto-attachment',
      'restore-permissions',
    ])
  })

  test('keeps active auto when an auto outcome passes its runtime gate', () => {
    const events: string[] = []

    expect(
      runExit(events, createDependencies(events), 'yes-resume-auto-mode'),
    ).toBeFalse()
    expect(events).toEqual([
      'classifier-feature',
      'auto-gate',
      'auto-active',
    ])
  })

  test('exits active auto when an auto outcome runtime gate turns off', () => {
    const events: string[] = []

    expect(
      runExit(
        events,
        createDependencies(events, {
          isAutoModeGateEnabled: () => {
            events.push('auto-gate')
            return false
          },
        }),
        'yes-auto-clear-context',
      ),
    ).toBeTrue()
    expect(events).toEqual([
      'classifier-feature',
      'auto-gate',
      'auto-active',
      'deactivate-auto',
      'auto-attachment',
      'restore-permissions',
    ])
  })

  test('reads active state but never exits for rejection', () => {
    const events: string[] = []

    expect(runExit(events, createDependencies(events), 'no')).toBeFalse()
    expect(events).toEqual(['classifier-feature', 'auto-active'])
  })

  test('keeps permissions when auto is already inactive', () => {
    const events: string[] = []

    expect(
      runExit(
        events,
        createDependencies(events, {
          isAutoModeActive: () => {
            events.push('auto-active')
            return false
          },
        }),
        'yes-default',
      ),
    ).toBeFalse()
    expect(events).toEqual(['classifier-feature', 'auto-active'])
  })
})
