import {
  refinePlanWithUltraplan as runRefinePlanWithUltraplan,
  type RefinePlanWithUltraplanDependencies,
  type RefinePlanWithUltraplanInput,
} from '../application/plans/refinePlanWithUltraplan.js'
import {
  type UltraplanRefinementInfrastructure,
  type UltraplanRefinementLaunchInput,
  ultraplanRefinementInfrastructure,
} from '../infrastructure/plans/ultraplanRefinement.js'
import {
  type AnalyticsMetadata_I_VERIFIED_THIS_IS_NOT_CODE_OR_FILEPATHS,
  logEvent,
} from '../services/analytics/index.js'
import { isPlanModeInterviewPhaseEnabled } from '../utils/planModeV2.js'

export type UltraplanRefinementInput = RefinePlanWithUltraplanInput &
  Pick<UltraplanRefinementLaunchInput, 'getAppState' | 'setAppState'>

export type UltraplanRefinementComposition = {
  recordPlanExit: RefinePlanWithUltraplanDependencies['recordPlanExit']
  infrastructure: UltraplanRefinementInfrastructure
}

export function createUltraplanRefinement(
  composition: UltraplanRefinementComposition,
): (input: UltraplanRefinementInput) => void {
  return input => {
    const { getAppState, setAppState, ...applicationInput } = input
    runRefinePlanWithUltraplan(
      {
        recordPlanExit: composition.recordPlanExit,
        launchRefinement: plan =>
          composition.infrastructure.launch({
            plan,
            getAppState,
            setAppState,
          }),
        publishLaunchMessage: composition.infrastructure.publish,
        reportLaunchError: composition.infrastructure.report,
      },
      applicationInput,
    )
  }
}

/** Runtime-composed Ultraplan flow for the ExitPlan presentation. */
export const refinePlanWithUltraplan = createUltraplanRefinement({
  recordPlanExit: event =>
    logEvent('tengu_plan_exit', {
      planLengthChars: event.planLengthChars,
      outcome:
        event.outcome as AnalyticsMetadata_I_VERIFIED_THIS_IS_NOT_CODE_OR_FILEPATHS,
      interviewPhaseEnabled: isPlanModeInterviewPhaseEnabled(),
      planStructureVariant:
        event.planStructureVariant as AnalyticsMetadata_I_VERIFIED_THIS_IS_NOT_CODE_OR_FILEPATHS,
    }),
  infrastructure: ultraplanRefinementInfrastructure,
})
