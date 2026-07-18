import {
  editPlanExternally as runEditPlanExternally,
  type EditPlanExternallyDependencies,
  type EditPlanExternallyInput,
} from '../application/plans/editPlanExternally.js'
import {
  editPlanFile,
  editPlanPrompt,
} from '../infrastructure/plans/planEditor.js'
import { logEvent } from '../services/analytics/index.js'

const dependencies: EditPlanExternallyDependencies = {
  recordEditorUse: () => logEvent('tengu_plan_external_editor_used', {}),
  editFile: editPlanFile,
  editPrompt: editPlanPrompt,
}

export function createPlanExternalEditor(
  adapters: EditPlanExternallyDependencies,
): (input: EditPlanExternallyInput) => void {
  return input => runEditPlanExternally(adapters, input)
}

/** Runtime-composed editor flow for the ExitPlan presentation. */
export const editPlanExternally = createPlanExternalEditor(dependencies)
