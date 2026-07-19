import { feature } from 'bun:bundle'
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
import { restoreDangerousPermissions } from '../utils/permissions/permissionSetup.js'
import { isPlanModeInterviewPhaseEnabled } from '../utils/planModeV2.js'
import {
  setHasExitedPlanMode,
  setNeedsAutoModeExitAttachment,
  setNeedsPlanModeExitAttachment,
} from './state.js'

/* eslint-disable @typescript-eslint/no-require-imports */
const autoModeStateModule = feature('TRANSCRIPT_CLASSIFIER')
  ? (require('../utils/permissions/autoModeState.js') as typeof import('../utils/permissions/autoModeState.js'))
  : null
/* eslint-enable @typescript-eslint/no-require-imports */

export type EmptyPlanApprovalInput = Omit<
  RespondToEmptyPlanApprovalInput,
  'restoreAutoPermissions'
> & {
  updateToolPermissionContext(
    update: (context: ToolPermissionContext) => ToolPermissionContext,
  ): void
}

export type EmptyPlanApprovalComposition = {
  application: RespondToEmptyPlanApprovalDependencies
  restorePermissions(context: ToolPermissionContext): ToolPermissionContext
}

export function createEmptyPlanApprovalHandler(
  composition: EmptyPlanApprovalComposition,
): (input: EmptyPlanApprovalInput) => void {
  return input => {
    const { updateToolPermissionContext, ...applicationInput } = input
    runRespondToEmptyPlanApproval(composition.application, {
      ...applicationInput,
      restoreAutoPermissions: () =>
        updateToolPermissionContext(context =>
          composition.restorePermissions(context),
        ),
    })
  }
}

const dependencies: RespondToEmptyPlanApprovalDependencies = {
  recordPlanExit: event =>
    logEvent('tengu_plan_exit', {
      planLengthChars: event.planLengthChars,
      outcome:
        event.outcome as AnalyticsMetadata_I_VERIFIED_THIS_IS_NOT_CODE_OR_FILEPATHS,
      interviewPhaseEnabled: isPlanModeInterviewPhaseEnabled(),
      planStructureVariant:
        event.planStructureVariant as AnalyticsMetadata_I_VERIFIED_THIS_IS_NOT_CODE_OR_FILEPATHS,
    }),
  isClassifierFeatureEnabled: () =>
    feature('TRANSCRIPT_CLASSIFIER') ? true : false,
  isAutoModeActive: () => autoModeStateModule?.isAutoModeActive() ?? false,
  deactivateAutoMode: () => autoModeStateModule?.setAutoModeActive(false),
  markAutoModeExitAttachment: () => setNeedsAutoModeExitAttachment(true),
  markExitedPlanMode: () => setHasExitedPlanMode(true),
  markPlanModeExitAttachment: () => setNeedsPlanModeExitAttachment(true),
}

/** Runtime-composed empty-plan response flow for ExitPlan. */
export const respondToEmptyPlanApproval = createEmptyPlanApprovalHandler({
  application: dependencies,
  restorePermissions: context => ({
    ...restoreDangerousPermissions(context),
    prePlanMode: undefined,
  }),
})
