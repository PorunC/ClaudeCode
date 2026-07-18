import type { ImageBlockParam } from '@anthropic-ai/sdk/resources/messages.mjs'
import {
  rejectPlan as runRejectPlan,
  type RejectPlanDependencies,
  type RejectPlanInput,
} from '../application/plans/rejectPlan.js'
import { preparePlanFeedbackImage } from '../infrastructure/plans/planFeedbackImage.js'
import {
  type AnalyticsMetadata_I_VERIFIED_THIS_IS_NOT_CODE_OR_FILEPATHS,
  logEvent,
} from '../services/analytics/index.js'
import { isPlanModeInterviewPhaseEnabled } from '../utils/planModeV2.js'

const dependencies: RejectPlanDependencies<ImageBlockParam> = {
  recordPlanExit: event =>
    logEvent('tengu_plan_exit', {
      planLengthChars: event.planLengthChars,
      outcome:
        event.outcome as AnalyticsMetadata_I_VERIFIED_THIS_IS_NOT_CODE_OR_FILEPATHS,
      interviewPhaseEnabled: isPlanModeInterviewPhaseEnabled(),
      planStructureVariant:
        event.planStructureVariant as AnalyticsMetadata_I_VERIFIED_THIS_IS_NOT_CODE_OR_FILEPATHS,
    }),
  prepareImage: preparePlanFeedbackImage,
}

/** Runtime-composed rejection flow for the ExitPlan presentation. */
export function rejectPlan(
  input: RejectPlanInput<ImageBlockParam>,
): Promise<boolean> {
  return runRejectPlan(dependencies, input)
}
