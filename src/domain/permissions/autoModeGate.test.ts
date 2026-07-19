import { describe, expect, test } from 'bun:test'
import {
  getAutoModeKickOutTransition,
  isAutoModeBlockedByFastMode,
  parseAutoModeEnabledState,
  resolveAutoModeGateAvailability,
  shouldNotifyAutoModeUnavailable,
} from './autoModeGate.js'

describe('auto mode gate domain policy', () => {
  test('parses only the three supported remote states and fails closed', () => {
    expect(parseAutoModeEnabledState('enabled')).toBe('enabled')
    expect(parseAutoModeEnabledState('disabled')).toBe('disabled')
    expect(parseAutoModeEnabledState('opt-in')).toBe('opt-in')
    expect(parseAutoModeEnabledState(undefined)).toBe('disabled')
    expect(parseAutoModeEnabledState('unexpected')).toBe('disabled')
  })

  test('fires the temporary fast-mode breaker for runtime and Ant model signals', () => {
    expect(
      isAutoModeBlockedByFastMode({
        disableFastMode: true,
        fastMode: true,
        isAntUser: false,
        model: 'model',
      }),
    ).toBe(true)
    expect(
      isAutoModeBlockedByFastMode({
        disableFastMode: true,
        fastMode: false,
        isAntUser: true,
        model: 'CAPYBARA-V2-FAST[1M]',
      }),
    ).toBe(true)
    expect(
      isAutoModeBlockedByFastMode({
        disableFastMode: false,
        fastMode: true,
        isAntUser: true,
        model: 'model-fast',
      }),
    ).toBe(false)
    expect(
      isAutoModeBlockedByFastMode({
        disableFastMode: true,
        fastMode: false,
        isAntUser: false,
        model: 'model-fast',
      }),
    ).toBe(false)
  })

  test('resolves entry, carousel, and unavailable-reason precedence', () => {
    expect(
      resolveAutoModeGateAvailability({
        enabledState: 'enabled',
        disabledBySettings: false,
        modelSupported: true,
        hasOptedIn: false,
      }),
    ).toEqual({
      circuitBroken: false,
      modelSupported: true,
      carouselAvailable: true,
      canEnterAuto: true,
      unavailableReason: null,
    })
    expect(
      resolveAutoModeGateAvailability({
        enabledState: 'opt-in',
        disabledBySettings: false,
        modelSupported: true,
        hasOptedIn: false,
      }),
    ).toMatchObject({
      circuitBroken: false,
      carouselAvailable: false,
      canEnterAuto: true,
      unavailableReason: null,
    })
    expect(
      resolveAutoModeGateAvailability({
        enabledState: 'disabled',
        disabledBySettings: true,
        modelSupported: false,
        hasOptedIn: true,
      }),
    ).toMatchObject({
      circuitBroken: true,
      carouselAvailable: false,
      canEnterAuto: false,
      unavailableReason: 'settings',
    })
    expect(
      resolveAutoModeGateAvailability({
        enabledState: 'disabled',
        disabledBySettings: false,
        modelSupported: false,
        hasOptedIn: true,
      }).unavailableReason,
    ).toBe('circuit-breaker')
    expect(
      resolveAutoModeGateAvailability({
        enabledState: 'enabled',
        disabledBySettings: false,
        modelSupported: false,
        hasOptedIn: true,
      }).unavailableReason,
    ).toBe('model')
  })

  test('classifies kick-out transitions from the fresh context', () => {
    expect(
      getAutoModeKickOutTransition({
        mode: 'auto',
        hasStrippedDangerousRules: false,
      }),
    ).toBe('auto')
    expect(
      getAutoModeKickOutTransition({
        mode: 'plan',
        prePlanMode: 'auto',
        hasStrippedDangerousRules: false,
      }),
    ).toBe('plan')
    expect(
      getAutoModeKickOutTransition({
        mode: 'plan',
        prePlanMode: 'default',
        hasStrippedDangerousRules: true,
      }),
    ).toBe('plan')
    expect(
      getAutoModeKickOutTransition({
        mode: 'acceptEdits',
        hasStrippedDangerousRules: true,
      }),
    ).toBe('none')
  })

  test('notifies active auto users and unrepeated CLI intent only', () => {
    const context = {
      mode: 'default',
      isAutoModeAvailable: true,
      hasStrippedDangerousRules: false,
    }
    expect(
      shouldNotifyAutoModeUnavailable({
        context: { ...context, mode: 'auto' },
        autoModeFlagCli: false,
      }),
    ).toBe(true)
    expect(
      shouldNotifyAutoModeUnavailable({
        context,
        autoModeFlagCli: true,
      }),
    ).toBe(true)
    expect(
      shouldNotifyAutoModeUnavailable({
        context: { ...context, isAutoModeAvailable: false },
        autoModeFlagCli: true,
      }),
    ).toBe(false)
    expect(
      shouldNotifyAutoModeUnavailable({
        context,
        autoModeFlagCli: false,
      }),
    ).toBe(false)
  })
})
