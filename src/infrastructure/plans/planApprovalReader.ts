import type { PlanApprovalReader } from '../../application/plans/loadPlanForApproval.js'
import { getPlan, getPlanFilePath } from '../../utils/plans.js'

export type PlanApprovalReaderDependencies = {
  getPlanFilePath: typeof getPlanFilePath
  getPlan: typeof getPlan
}

const defaultDependencies: PlanApprovalReaderDependencies = {
  getPlanFilePath,
  getPlan,
}

/** Expose current-session plan storage through the approval read port. */
export function createPlanApprovalReader(
  dependencies: PlanApprovalReaderDependencies = defaultDependencies,
): PlanApprovalReader {
  return {
    getPlanFilePath: () => dependencies.getPlanFilePath(),
    readPlan: () => dependencies.getPlan(),
  }
}

export const planApprovalReader = createPlanApprovalReader()
