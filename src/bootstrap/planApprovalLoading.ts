import {
  loadInitialPlanApprovalContent as runLoadInitialPlanApprovalContent,
  loadPlanApprovalView as runLoadPlanApprovalView,
  type LoadInitialPlanApprovalContentInput,
  type PlanApprovalReader,
  type PlanApprovalView,
} from '../application/plans/loadPlanForApproval.js'
import { planApprovalReader } from '../infrastructure/plans/planApprovalReader.js'
import { EXIT_PLAN_MODE_V2_TOOL_NAME } from '../tools/ExitPlanModeTool/constants.js'

export type PlanApprovalLoadingComposition = {
  fileBackedToolName: string
  reader: PlanApprovalReader
}

export type LoadComposedPlanApprovalViewInput = {
  toolName: string
  submittedPlan: string | undefined
}

export type ComposedPlanApprovalView = PlanApprovalView & {
  isFileBacked: boolean
}

export type PlanApprovalLoader = {
  loadView(input: LoadComposedPlanApprovalViewInput): ComposedPlanApprovalView
  loadInitialContent(input: LoadInitialPlanApprovalContentInput): string
}

export function createPlanApprovalLoader(
  composition: PlanApprovalLoadingComposition,
): PlanApprovalLoader {
  return {
    loadView: input => {
      const isFileBacked = input.toolName === composition.fileBackedToolName
      return {
        isFileBacked,
        ...runLoadPlanApprovalView(composition.reader, {
          fileBacked: isFileBacked,
          submittedPlan: input.submittedPlan,
        }),
      }
    },
    loadInitialContent: input =>
      runLoadInitialPlanApprovalContent(composition.reader, input),
  }
}

const loader = createPlanApprovalLoader({
  fileBackedToolName: EXIT_PLAN_MODE_V2_TOOL_NAME,
  reader: planApprovalReader,
})

export const loadPlanApprovalView = loader.loadView
export const loadInitialPlanApprovalContent = loader.loadInitialContent
