import { describe, expect, test } from 'bun:test'
import { buildPlanApprovalOptionViewModels } from './planApprovalOptions.js'

describe('plan approval option view-model presentation', () => {
  test('formats auto choices and preserves feedback callback identity', () => {
    const onFeedbackChange = (_value: string): void => {}
    const options = buildPlanApprovalOptionViewModels({
      showClearContext: true,
      showUltraplan: true,
      usedPercent: 67,
      classifierFeatureEnabled: true,
      autoModeAvailable: true,
      bypassPermissionsModeAvailable: true,
      onFeedbackChange,
    })

    expect(options).toEqual([
      {
        label: 'Yes, clear context (67% used) and use auto mode',
        value: 'yes-auto-clear-context',
      },
      { label: 'Yes, and use auto mode', value: 'yes-resume-auto-mode' },
      {
        label: 'Yes, manually approve edits',
        value: 'yes-default-keep-context',
      },
      {
        label: 'No, refine with Ultraplan on Claude Code on the web',
        value: 'ultraplan',
      },
      {
        type: 'input',
        label: 'No, keep planning',
        value: 'no',
        placeholder: 'Tell Claude what to change',
        description: 'shift+tab to approve with this feedback',
        onChange: onFeedbackChange,
      },
    ])
  })

  test('formats bypass choices without a context usage suffix', () => {
    expect(
      buildPlanApprovalOptionViewModels({
        showClearContext: true,
        showUltraplan: false,
        usedPercent: null,
        classifierFeatureEnabled: false,
        autoModeAvailable: true,
        bypassPermissionsModeAvailable: true,
        onFeedbackChange: () => {},
      }).map(({ label, value }) => ({ label, value })),
    ).toEqual([
      {
        label: 'Yes, clear context and bypass permissions',
        value: 'yes-bypass-permissions',
      },
      {
        label: 'Yes, and bypass permissions',
        value: 'yes-accept-edits-keep-context',
      },
      {
        label: 'Yes, manually approve edits',
        value: 'yes-default-keep-context',
      },
      { label: 'No, keep planning', value: 'no' },
    ])
  })

  test('formats accept-edits choices when elevated modes are unavailable', () => {
    expect(
      buildPlanApprovalOptionViewModels({
        showClearContext: false,
        showUltraplan: false,
        usedPercent: null,
        classifierFeatureEnabled: true,
        autoModeAvailable: undefined,
        bypassPermissionsModeAvailable: undefined,
        onFeedbackChange: () => {},
      }).map(({ label, value }) => ({ label, value })),
    ).toEqual([
      {
        label: 'Yes, auto-accept edits',
        value: 'yes-accept-edits-keep-context',
      },
      {
        label: 'Yes, manually approve edits',
        value: 'yes-default-keep-context',
      },
      { label: 'No, keep planning', value: 'no' },
    ])
  })
})
