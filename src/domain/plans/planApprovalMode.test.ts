import { describe, expect, test } from 'bun:test'
import { getPlanApprovalElevatedMode } from './planApprovalMode.js'

describe('plan approval mode rules', () => {
  test('prioritizes enabled auto mode over bypass permissions', () => {
    expect(
      getPlanApprovalElevatedMode({
        classifierFeatureEnabled: true,
        autoModeAvailable: true,
        bypassPermissionsModeAvailable: true,
      }),
    ).toBe('auto')
  })

  test('does not offer auto mode when its feature is disabled', () => {
    expect(
      getPlanApprovalElevatedMode({
        classifierFeatureEnabled: false,
        autoModeAvailable: true,
        bypassPermissionsModeAvailable: true,
      }),
    ).toBe('bypassPermissions')
  })

  test('falls back from bypass permissions to accept edits', () => {
    expect(
      getPlanApprovalElevatedMode({
        classifierFeatureEnabled: true,
        autoModeAvailable: false,
        bypassPermissionsModeAvailable: true,
      }),
    ).toBe('bypassPermissions')
    expect(
      getPlanApprovalElevatedMode({
        classifierFeatureEnabled: true,
        autoModeAvailable: undefined,
        bypassPermissionsModeAvailable: undefined,
      }),
    ).toBe('acceptEdits')
  })
})
