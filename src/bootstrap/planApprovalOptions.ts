import { feature } from 'bun:bundle'
import {
  getPlanApprovalContextUsedPercent as runGetPlanApprovalContextUsedPercent,
  type PlanApprovalUsage,
} from '../application/plans/getPlanApprovalContextUsedPercent.js'
import { calculateContextPercentages, getContextWindowForModel } from '../utils/context.js'
import { getMainLoopModel, getRuntimeMainLoopModel } from '../utils/model/model.js'
import type { PermissionMode } from '../utils/permissions/PermissionMode.js'
import { getSdkBetas } from './state.js'

const contextDependencies = {
  getMainLoopModel,
  getRuntimeMainLoopModel,
  getSdkBetas,
  getContextWindowForModel,
  calculateContextPercentages,
}

export function isTranscriptClassifierFeatureEnabled(): boolean {
  return feature('TRANSCRIPT_CLASSIFIER') ? true : false
}

/** Runtime-composed context usage for the plan approval presentation. */
export function getPlanApprovalContextUsedPercent(
  usage: PlanApprovalUsage | undefined,
  permissionMode: PermissionMode,
): number | null {
  return runGetPlanApprovalContextUsedPercent(
    contextDependencies,
    usage,
    permissionMode,
  )
}
