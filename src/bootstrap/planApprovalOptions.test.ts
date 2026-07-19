import { expect, test } from 'bun:test'
import { buildPlanApprovalOptions } from '../components/permissions/ExitPlanModePermissionRequest/ExitPlanModePermissionRequest.js'
import { buildPlanApprovalOptionViewModels } from '../presentation/plans/planApprovalOptions.js'
import { isTranscriptClassifierFeatureEnabled } from './planApprovalOptions.js'

test('plan approval composition preserves the legacy option facade', () => {
  const onFeedbackChange = (_value: string): void => {}
  const input = {
    showClearContext: true,
    showUltraplan: true,
    usedPercent: 15,
    isAutoModeAvailable: true,
    isBypassPermissionsModeAvailable: true,
    onFeedbackChange,
  }

  expect(buildPlanApprovalOptions(input)).toEqual(
    buildPlanApprovalOptionViewModels({
      showClearContext: input.showClearContext,
      showUltraplan: input.showUltraplan,
      usedPercent: input.usedPercent,
      classifierFeatureEnabled: isTranscriptClassifierFeatureEnabled(),
      autoModeAvailable: input.isAutoModeAvailable,
      bypassPermissionsModeAvailable:
        input.isBypassPermissionsModeAvailable,
      onFeedbackChange,
    }),
  )
})
