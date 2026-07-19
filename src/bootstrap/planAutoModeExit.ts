import { feature } from 'bun:bundle'
import {
  exitPlanAutoMode as runExitPlanAutoMode,
  type ExitPlanAutoModeDependencies,
  type ExitPlanAutoModeInput as ApplicationInput,
} from '../application/plans/exitPlanAutoMode.js'
import type { ToolPermissionContext } from '../Tool.js'
import { isAutoModeGateEnabled } from '../utils/permissions/permissionSetup.js'
import { restoreDangerousPermissions } from './dangerousPermissions.js'
import { setNeedsAutoModeExitAttachment } from './state.js'

/* eslint-disable @typescript-eslint/no-require-imports */
const autoModeStateModule = feature('TRANSCRIPT_CLASSIFIER')
  ? (require('../utils/permissions/autoModeState.js') as typeof import('../utils/permissions/autoModeState.js'))
  : null
/* eslint-enable @typescript-eslint/no-require-imports */

export type ExitPlanAutoModeInput = Omit<
  ApplicationInput,
  'restorePermissions'
> & {
  updateToolPermissionContext(
    update: (context: ToolPermissionContext) => ToolPermissionContext,
  ): void
}

export type PlanAutoModeExitComposition = {
  application: ExitPlanAutoModeDependencies
  restorePermissions(context: ToolPermissionContext): ToolPermissionContext
}

export type PlanAutoModeExitHandler = (
  input: ExitPlanAutoModeInput,
) => boolean

export function createPlanAutoModeExitHandler(
  composition: PlanAutoModeExitComposition,
): PlanAutoModeExitHandler {
  return input => {
    const { updateToolPermissionContext, ...applicationInput } = input
    return runExitPlanAutoMode(composition.application, {
      ...applicationInput,
      restorePermissions: () =>
        updateToolPermissionContext(context =>
          composition.restorePermissions(context),
        ),
    })
  }
}

const dependencies: ExitPlanAutoModeDependencies = {
  isClassifierFeatureEnabled: () =>
    feature('TRANSCRIPT_CLASSIFIER') ? true : false,
  isAutoModeGateEnabled,
  isAutoModeActive: () => autoModeStateModule?.isAutoModeActive() ?? false,
  deactivateAutoMode: () => autoModeStateModule?.setAutoModeActive(false),
  markAutoModeExitAttachment: () => setNeedsAutoModeExitAttachment(true),
}

/** Runtime-composed auto cleanup shared by every ExitPlan response flow. */
export const exitPlanAutoMode = createPlanAutoModeExitHandler({
  application: dependencies,
  restorePermissions: context => ({
    ...restoreDangerousPermissions(context),
    prePlanMode: undefined,
  }),
})
