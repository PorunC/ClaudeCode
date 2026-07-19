import {
  cancelPlanApproval as runCancelPlanApproval,
  type CancelPlanApprovalDependencies,
  type CancelPlanApprovalInput,
} from '../application/plans/cancelPlanApproval.js'
import {
  type AnalyticsMetadata_I_VERIFIED_THIS_IS_NOT_CODE_OR_FILEPATHS,
  logEvent,
} from '../services/analytics/index.js'
import { isPlanModeInterviewPhaseEnabled } from '../utils/planModeV2.js'

const dependencies: CancelPlanApprovalDependencies = {
  recordPlanExit: event =>
    logEvent('tengu_plan_exit', {
      planLengthChars: event.planLengthChars,
      outcome:
        event.outcome as AnalyticsMetadata_I_VERIFIED_THIS_IS_NOT_CODE_OR_FILEPATHS,
      interviewPhaseEnabled: isPlanModeInterviewPhaseEnabled(),
      planStructureVariant:
        event.planStructureVariant as AnalyticsMetadata_I_VERIFIED_THIS_IS_NOT_CODE_OR_FILEPATHS,
    }),
}

export type PlanApprovalCancellationHandler = (
  input: CancelPlanApprovalInput,
) => void

export function createPlanApprovalCancellation(
  adapters: CancelPlanApprovalDependencies,
): PlanApprovalCancellationHandler {
  return input => runCancelPlanApproval(adapters, input)
}

/** Runtime-composed no-feedback cancellation shared by ExitPlan views. */
export const cancelPlanApproval =
  createPlanApprovalCancellation(dependencies)
