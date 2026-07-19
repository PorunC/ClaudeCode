import { describe, expect, test } from 'bun:test'
import {
  getAutoModeUnavailableReason,
  isAutoModeGateEnabled,
  prepareContextForPlanMode,
  shouldPlanUseAutoMode,
  transitionPermissionMode,
  transitionPlanAutoMode,
} from './permissionModeTransitions.js'

describe('permission mode transition composition', () => {
  test('preserves every historical permission setup facade identity', async () => {
    const legacy = await import(
      '../utils/permissions/permissionSetup.js'
    )

    expect(legacy.getAutoModeUnavailableReason).toBe(
      getAutoModeUnavailableReason,
    )
    expect(legacy.isAutoModeGateEnabled).toBe(
      isAutoModeGateEnabled,
    )
    expect(legacy.prepareContextForPlanMode).toBe(
      prepareContextForPlanMode,
    )
    expect(legacy.shouldPlanUseAutoMode).toBe(shouldPlanUseAutoMode)
    expect(legacy.transitionPermissionMode).toBe(
      transitionPermissionMode,
    )
    expect(legacy.transitionPlanAutoMode).toBe(
      transitionPlanAutoMode,
    )
  })

  test('preserves the same-mode fast path without runtime reads', () => {
    const context = {
      mode: 'default' as const,
      additionalWorkingDirectories: new Map(),
      alwaysAllowRules: {},
      alwaysDenyRules: {},
      alwaysAskRules: {},
      isBypassPermissionsModeAvailable: false,
    }

    expect(
      transitionPermissionMode(
        'default',
        'default',
        context,
      ),
    ).toBe(context)
  })
})
