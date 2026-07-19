import { describe, expect, test } from 'bun:test'
import { buildPlanApprovalChoices } from './buildPlanApprovalChoices.js'

describe('plan approval choice orchestration', () => {
  test('keeps the established option order with all optional choices', () => {
    expect(
      buildPlanApprovalChoices({
        showClearContext: true,
        showUltraplan: true,
        usedPercent: 42,
        classifierFeatureEnabled: true,
        autoModeAvailable: true,
        bypassPermissionsModeAvailable: true,
      }),
    ).toEqual([
      { kind: 'clearContext', mode: 'auto', usedPercent: 42 },
      { kind: 'keepContext', mode: 'auto' },
      { kind: 'manualApproval' },
      { kind: 'ultraplan' },
      { kind: 'continuePlanning' },
    ])
  })

  test('omits optional choices without changing the required order', () => {
    expect(
      buildPlanApprovalChoices({
        showClearContext: false,
        showUltraplan: false,
        usedPercent: null,
        classifierFeatureEnabled: false,
        autoModeAvailable: true,
        bypassPermissionsModeAvailable: false,
      }),
    ).toEqual([
      { kind: 'keepContext', mode: 'acceptEdits' },
      { kind: 'manualApproval' },
      { kind: 'continuePlanning' },
    ])
  })
})
