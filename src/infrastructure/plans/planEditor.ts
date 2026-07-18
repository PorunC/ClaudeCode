import type { PlanEditorResult } from '../../application/plans/editPlanExternally.js'
import {
  editFileInEditor,
  editPromptInEditor,
} from '../../utils/promptEditor.js'

export type PlanEditorDependencies = {
  editFile: typeof editFileInEditor
  editPrompt: typeof editPromptInEditor
}

const defaultDependencies: PlanEditorDependencies = {
  editFile: editFileInEditor,
  editPrompt: editPromptInEditor,
}

export function editPlanFile(
  filePath: string,
  dependencies: PlanEditorDependencies = defaultDependencies,
): PlanEditorResult {
  return dependencies.editFile(filePath)
}

export function editPlanPrompt(
  content: string,
  dependencies: PlanEditorDependencies = defaultDependencies,
): PlanEditorResult {
  return dependencies.editPrompt(content)
}
