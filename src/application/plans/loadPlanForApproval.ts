import {
  getInitialPlanApprovalContent,
  getPlanApprovalInputPlan,
  isPlanApprovalEmpty,
  shouldReadInitialPlan,
} from '../../domain/plans/planApprovalContent.js'

export type PlanApprovalReader = {
  getPlanFilePath(): string
  readPlan(): string | null
}

export type LoadPlanApprovalViewInput = {
  fileBacked: boolean
  submittedPlan: string | undefined
}

export type PlanApprovalView = {
  inputPlan: string | undefined
  planFilePath: string | undefined
  isEmpty: boolean
}

export type LoadInitialPlanApprovalContentInput = {
  inputPlan: string | undefined
  missingPlanContent: string
}

/** Read the approval view on every render, preserving path-before-content I/O. */
export function loadPlanApprovalView(
  reader: PlanApprovalReader,
  input: LoadPlanApprovalViewInput,
): PlanApprovalView {
  const inputPlan = getPlanApprovalInputPlan(
    input.fileBacked,
    input.submittedPlan,
  )
  const planFilePath = input.fileBacked
    ? reader.getPlanFilePath()
    : undefined
  const rawPlan = inputPlan ?? reader.readPlan()
  return {
    inputPlan,
    planFilePath,
    isEmpty: isPlanApprovalEmpty(rawPlan),
  }
}

/** Load the lazy React state independently from the per-render view read. */
export function loadInitialPlanApprovalContent(
  reader: PlanApprovalReader,
  input: LoadInitialPlanApprovalContentInput,
): string {
  if (!shouldReadInitialPlan(input.inputPlan)) return input.inputPlan as string
  return getInitialPlanApprovalContent(
    reader.readPlan(),
    input.missingPlanContent,
  )
}
