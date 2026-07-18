import { describe, expect, test } from 'bun:test'
import { getCurrentContextPlanDecision } from './currentContextAcceptance.js'

describe('current-context plan acceptance domain rules', () => {
  test('selects accept-edits or bypass from current availability', () => {
    expect(
      getCurrentContextPlanDecision({
        outcome: 'yes-accept-edits-keep-context',
        bypassPermissionsAvailable: false,
        classifierFeatureEnabled: false,
        autoModeEnabled: false,
      }),
    ).toEqual({ kind: 'standard', mode: 'acceptEdits' })
    expect(
      getCurrentContextPlanDecision({
        outcome: 'yes-accept-edits-keep-context',
        bypassPermissionsAvailable: true,
        classifierFeatureEnabled: false,
        autoModeEnabled: false,
      }),
    ).toEqual({ kind: 'standard', mode: 'bypassPermissions' })
  })

  test('keeps default mode for explicit default and gated-off auto resume', () => {
    expect(
      getCurrentContextPlanDecision({
        outcome: 'yes-default-keep-context',
        bypassPermissionsAvailable: false,
        classifierFeatureEnabled: false,
        autoModeEnabled: false,
      }),
    ).toEqual({ kind: 'standard', mode: 'default' })
    expect(
      getCurrentContextPlanDecision({
        outcome: 'yes-resume-auto-mode',
        bypassPermissionsAvailable: false,
        classifierFeatureEnabled: true,
        autoModeEnabled: false,
      }),
    ).toEqual({ kind: 'standard', mode: 'default' })
  })

  test('resumes auto only when its feature and runtime gate are enabled', () => {
    expect(
      getCurrentContextPlanDecision({
        outcome: 'yes-resume-auto-mode',
        bypassPermissionsAvailable: false,
        classifierFeatureEnabled: true,
        autoModeEnabled: true,
      }),
    ).toEqual({ kind: 'auto' })
    expect(
      getCurrentContextPlanDecision({
        outcome: 'yes-resume-auto-mode',
        bypassPermissionsAvailable: false,
        classifierFeatureEnabled: false,
        autoModeEnabled: true,
      }),
    ).toBeNull()
    expect(
      getCurrentContextPlanDecision({
        outcome: 'no',
        bypassPermissionsAvailable: false,
        classifierFeatureEnabled: true,
        autoModeEnabled: true,
      }),
    ).toBeNull()
  })
})
