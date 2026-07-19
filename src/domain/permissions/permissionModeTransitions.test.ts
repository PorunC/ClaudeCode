import { describe, expect, test } from 'bun:test'
import {
  getAutoModeUnavailableReason,
  getClassifierModeTransition,
  getPlanAutoModeReconciliation,
  getPlanModeEntryTransition,
} from './permissionModeTransitions.js'

describe('permission mode transition policy', () => {
  test('selects classifier activation and deactivation transitions', () => {
    expect(
      getClassifierModeTransition({
        fromMode: 'default',
        toMode: 'plan',
        autoModeActive: false,
      }),
    ).toBe('enter-plan')
    expect(
      getClassifierModeTransition({
        fromMode: 'default',
        toMode: 'auto',
        autoModeActive: false,
      }),
    ).toBe('activate')
    expect(
      getClassifierModeTransition({
        fromMode: 'auto',
        toMode: 'default',
        autoModeActive: false,
      }),
    ).toBe('deactivate')
    expect(
      getClassifierModeTransition({
        fromMode: 'plan',
        toMode: 'default',
        autoModeActive: true,
      }),
    ).toBe('deactivate')
    expect(
      getClassifierModeTransition({
        fromMode: 'plan',
        toMode: 'default',
        autoModeActive: false,
      }),
    ).toBe('none')
  })

  test('selects every plan entry transition', () => {
    expect(
      getPlanModeEntryTransition({
        currentMode: 'plan',
        classifierEnabled: true,
        useAutoMode: true,
      }),
    ).toBe('unchanged')
    expect(
      getPlanModeEntryTransition({
        currentMode: 'auto',
        classifierEnabled: true,
        useAutoMode: true,
      }),
    ).toBe('keep-auto')
    expect(
      getPlanModeEntryTransition({
        currentMode: 'auto',
        classifierEnabled: true,
        useAutoMode: false,
      }),
    ).toBe('deactivate-auto')
    expect(
      getPlanModeEntryTransition({
        currentMode: 'default',
        classifierEnabled: true,
        useAutoMode: true,
      }),
    ).toBe('activate-auto')
    expect(
      getPlanModeEntryTransition({
        currentMode: 'bypassPermissions',
        classifierEnabled: true,
        useAutoMode: true,
      }),
    ).toBe('plain')
    expect(
      getPlanModeEntryTransition({
        currentMode: 'default',
        classifierEnabled: false,
        useAutoMode: true,
      }),
    ).toBe('plain')
  })

  test('reconciles plan auto mode without activating dangerous entries', () => {
    expect(
      getPlanAutoModeReconciliation({
        mode: 'default',
        prePlanMode: undefined,
        wantAutoMode: true,
        autoModeActive: false,
      }),
    ).toBe('none')
    expect(
      getPlanAutoModeReconciliation({
        mode: 'plan',
        prePlanMode: 'bypassPermissions',
        wantAutoMode: true,
        autoModeActive: false,
      }),
    ).toBe('none')
    expect(
      getPlanAutoModeReconciliation({
        mode: 'plan',
        prePlanMode: 'default',
        wantAutoMode: true,
        autoModeActive: true,
      }),
    ).toBe('restrip')
    expect(
      getPlanAutoModeReconciliation({
        mode: 'plan',
        prePlanMode: 'default',
        wantAutoMode: true,
        autoModeActive: false,
      }),
    ).toBe('activate')
    expect(
      getPlanAutoModeReconciliation({
        mode: 'plan',
        prePlanMode: 'auto',
        wantAutoMode: false,
        autoModeActive: true,
      }),
    ).toBe('deactivate')
  })

  test('uses settings, circuit breaker, then model reason precedence', () => {
    expect(
      getAutoModeUnavailableReason({
        disabledBySettings: true,
        circuitBroken: true,
        modelSupported: false,
      }),
    ).toBe('settings')
    expect(
      getAutoModeUnavailableReason({
        disabledBySettings: false,
        circuitBroken: true,
        modelSupported: false,
      }),
    ).toBe('circuit-breaker')
    expect(
      getAutoModeUnavailableReason({
        disabledBySettings: false,
        circuitBroken: false,
        modelSupported: false,
      }),
    ).toBe('model')
    expect(
      getAutoModeUnavailableReason({
        disabledBySettings: false,
        circuitBroken: false,
        modelSupported: true,
      }),
    ).toBeNull()
  })
})
