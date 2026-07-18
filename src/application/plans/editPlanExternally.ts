import { getPlanEditorUpdate } from '../../domain/plans/externalPlanEdit.js'

export type PlanEditorResult = {
  content: string | null
  error?: string
}

export type EditPlanExternallyInput = {
  currentPlan: string
  filePath?: string
  notifyError(error: string): void
  markEdited(): void
  setPlan(content: string): void
  showSaved(): void
}

export type EditPlanExternallyDependencies = {
  recordEditorUse(): void
  editFile(filePath: string): PlanEditorResult | Promise<PlanEditorResult>
  editPrompt(content: string): PlanEditorResult | Promise<PlanEditorResult>
}

/** Launch the editor synchronously and apply its result on the next microtask. */
export function editPlanExternally(
  dependencies: EditPlanExternallyDependencies,
  input: EditPlanExternallyInput,
): void {
  dependencies.recordEditorUse()
  void (async () => {
    const kind = input.filePath ? 'file' : 'prompt'
    const result = input.filePath
      ? await dependencies.editFile(input.filePath)
      : await dependencies.editPrompt(input.currentPlan)

    if (result.error) input.notifyError(result.error)
    const update = getPlanEditorUpdate(kind, input.currentPlan, result.content)
    if (!update) return
    if (update.markEdited) input.markEdited()
    input.setPlan(update.content)
    input.showSaved()
  })()
}
