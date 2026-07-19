import {
  respondToEmptyPlanApproval as runRespondToEmptyPlanApproval,
  type RespondToEmptyPlanApprovalDependencies,
  type RespondToEmptyPlanApprovalInput,
} from '../application/plans/respondToEmptyPlanApproval.js'
import {
  type AnalyticsMetadata_I_VERIFIED_THIS_IS_NOT_CODE_OR_FILEPATHS,
  logEvent,
} from '../services/analytics/index.js'
import type { ToolPermissionContext } from '../Tool.js'
import { isPlanModeInterviewPhaseEnabled } from '../utils/planModeV2.js'
import {
  setHasExitedPlanMode,
  setNeedsPlanModeExitAttachment,
} from './state.js'
import {
  exitPlanAutoMode as runExitPlanAutoMode,
  type PlanAutoModeExitHandler,
} from './planAutoModeExit.js'
import {
  cancelPlanApproval as runCancelPlanApproval,
  type PlanApprovalCancellationHandler,
} from './planApprovalCancellation.js'

export type EmptyPlanApprovalInput = RespondToEmptyPlanApprovalInput & {
  updateToolPermissionContext(
    update: (context: ToolPermissionContext) => ToolPermissionContext,
  ): void
}

export type EmptyPlanApprovalComposition = {
  application: Omit<
    RespondToEmptyPlanApprovalDependencies,
    'cancelPlanApproval' | 'exitAutoMode'
  >
  cancelPlanApproval: PlanApprovalCancellationHandler
  exitAutoMode: PlanAutoModeExitHandler
}

export function createEmptyPlanApprovalHandler(
  composition: EmptyPlanApprovalComposition,
): (input: EmptyPlanApprovalInput) => void {
  return input => {
    const { updateToolPermissionContext, ...applicationInput } = input
    runRespondToEmptyPlanApproval(
      {
        ...composition.application,
        cancelPlanApproval: cancellation =>
          composition.cancelPlanApproval(cancellation),
        exitAutoMode: outcome => {
          composition.exitAutoMode({
            outcome,
            updateToolPermissionContext,
          })
        },
      },
      applicationInput,
    )
  }
}

const dependencies: EmptyPlanApprovalComposition['application'] = {
  recordPlanExit: event =>
    logEvent('tengu_plan_exit', {
      planLengthChars: event.planLengthChars,
      outcome:
        event.outcome as AnalyticsMetadata_I_VERIFIED_THIS_IS_NOT_CODE_OR_FILEPATHS,
      interviewPhaseEnabled: isPlanModeInterviewPhaseEnabled(),
      planStructureVariant:
        event.planStructureVariant as AnalyticsMetadata_I_VERIFIED_THIS_IS_NOT_CODE_OR_FILEPATHS,
    }),
  markExitedPlanMode: () => setHasExitedPlanMode(true),
  markPlanModeExitAttachment: () => setNeedsPlanModeExitAttachment(true),
}

/** Runtime-composed empty-plan response flow for ExitPlan. */
export const respondToEmptyPlanApproval = createEmptyPlanApprovalHandler({
  application: dependencies,
  cancelPlanApproval: runCancelPlanApproval,
  exitAutoMode: runExitPlanAutoMode,
})
