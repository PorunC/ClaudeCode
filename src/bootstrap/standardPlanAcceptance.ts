import {
  acceptStandardPlan as runAcceptStandardPlan,
  type AcceptStandardPlanDependencies,
  type AcceptStandardPlanInput,
} from '../application/plans/acceptStandardPlan.js'
import {
  type AnalyticsMetadata_I_VERIFIED_THIS_IS_NOT_CODE_OR_FILEPATHS,
  logEvent,
} from '../services/analytics/index.js'
import type { PermissionUpdate } from '../utils/permissions/PermissionUpdateSchema.js'
import { isPlanModeInterviewPhaseEnabled } from '../utils/planModeV2.js'
import { buildPermissionUpdates } from './planPermissionUpdates.js'
import {
  setHasExitedPlanMode,
  setNeedsPlanModeExitAttachment,
} from './state.js'

const dependencies: AcceptStandardPlanDependencies<PermissionUpdate> = {
  recordPlanExit: event =>
    logEvent('tengu_plan_exit', {
      planLengthChars: event.planLengthChars,
      outcome:
        event.outcome as AnalyticsMetadata_I_VERIFIED_THIS_IS_NOT_CODE_OR_FILEPATHS,
      interviewPhaseEnabled: isPlanModeInterviewPhaseEnabled(),
      planStructureVariant:
        event.planStructureVariant as AnalyticsMetadata_I_VERIFIED_THIS_IS_NOT_CODE_OR_FILEPATHS,
      hasFeedback: event.hasFeedback,
    }),
  markExitedPlanMode: () => setHasExitedPlanMode(true),
  markPlanModeExitAttachment: () => setNeedsPlanModeExitAttachment(true),
  buildPermissionUpdates,
}

export function createStandardPlanAcceptance(
  adapters: AcceptStandardPlanDependencies<PermissionUpdate>,
): <ToolInput>(
  input: AcceptStandardPlanInput<ToolInput, PermissionUpdate>,
) => boolean {
  return input => runAcceptStandardPlan(adapters, input)
}

/** Runtime-composed fallback approval flow for ExitPlan. */
export const acceptStandardPlan = createStandardPlanAcceptance(dependencies)
