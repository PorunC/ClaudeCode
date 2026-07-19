import { feature } from 'bun:bundle'
import {
  acceptPlanWithCurrentContext as runAcceptPlanWithCurrentContext,
  type AcceptPlanWithCurrentContextDependencies,
  type AcceptPlanWithCurrentContextInput,
} from '../application/plans/acceptWithCurrentContext.js'
import {
  type AnalyticsMetadata_I_VERIFIED_THIS_IS_NOT_CODE_OR_FILEPATHS,
  logEvent,
} from '../services/analytics/index.js'
import type { ToolPermissionContext } from '../Tool.js'
import type { PermissionUpdate } from '../utils/permissions/PermissionUpdateSchema.js'
import { isAutoModeGateEnabled } from '../utils/permissions/permissionSetup.js'
import { isPlanModeInterviewPhaseEnabled } from '../utils/planModeV2.js'
import { buildPermissionUpdates } from './planPermissionUpdates.js'
import { stripDangerousPermissionsForAutoMode } from './dangerousPermissions.js'
import {
  setHasExitedPlanMode,
  setNeedsPlanModeExitAttachment,
} from './state.js'

/* eslint-disable @typescript-eslint/no-require-imports */
const autoModeStateModule = feature('TRANSCRIPT_CLASSIFIER')
  ? (require('../utils/permissions/autoModeState.js') as typeof import('../utils/permissions/autoModeState.js'))
  : null
/* eslint-enable @typescript-eslint/no-require-imports */

const dependencies: AcceptPlanWithCurrentContextDependencies<PermissionUpdate> = {
  isClassifierFeatureEnabled: () =>
    feature('TRANSCRIPT_CLASSIFIER') ? true : false,
  isAutoModeEnabled: isAutoModeGateEnabled,
  recordPlanExit: event =>
    logEvent('tengu_plan_exit', {
      planLengthChars: event.planLengthChars,
      outcome:
        event.outcome as AnalyticsMetadata_I_VERIFIED_THIS_IS_NOT_CODE_OR_FILEPATHS,
      clearContext: false,
      interviewPhaseEnabled: isPlanModeInterviewPhaseEnabled(),
      planStructureVariant:
        event.planStructureVariant as AnalyticsMetadata_I_VERIFIED_THIS_IS_NOT_CODE_OR_FILEPATHS,
      hasFeedback: event.hasFeedback,
    }),
  markExitedPlanMode: () => setHasExitedPlanMode(true),
  markPlanModeExitAttachment: () => setNeedsPlanModeExitAttachment(true),
  activateAutoMode: () => autoModeStateModule?.setAutoModeActive(true),
  buildPermissionUpdates,
}

export type CurrentContextPlanAcceptanceInput<ToolInput> = Omit<
  AcceptPlanWithCurrentContextInput<ToolInput, PermissionUpdate>,
  'setAutoPermissionContext'
> & {
  updateToolPermissionContext(
    update: (context: ToolPermissionContext) => ToolPermissionContext,
  ): void
}

export type CurrentContextPlanAcceptanceComposition = {
  application: AcceptPlanWithCurrentContextDependencies<PermissionUpdate>
  stripAutoPermissions(context: ToolPermissionContext): ToolPermissionContext
}

export function createCurrentContextPlanAcceptance(
  composition: CurrentContextPlanAcceptanceComposition,
): <ToolInput>(input: CurrentContextPlanAcceptanceInput<ToolInput>) => boolean {
  return input => {
    const { updateToolPermissionContext, ...applicationInput } = input
    return runAcceptPlanWithCurrentContext(composition.application, {
      ...applicationInput,
      setAutoPermissionContext: () =>
        updateToolPermissionContext(context =>
          composition.stripAutoPermissions({
            ...context,
            mode: 'auto',
            prePlanMode: undefined,
          }),
        ),
    })
  }
}

export const acceptPlanWithCurrentContext =
  createCurrentContextPlanAcceptance({
    application: dependencies,
    stripAutoPermissions: stripDangerousPermissionsForAutoMode,
  })
