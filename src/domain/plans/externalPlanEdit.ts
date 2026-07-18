export type PlanEditorKind = 'file' | 'prompt'

export type PlanEditorUpdate = {
  content: string
  markEdited: boolean
}

/** Map editor output to the distinct file-backed and prompt update rules. */
export function getPlanEditorUpdate(
  kind: PlanEditorKind,
  currentPlan: string,
  editedContent: string | null,
): PlanEditorUpdate | null {
  if (editedContent === null) return null
  const changed = editedContent !== currentPlan
  if (kind === 'prompt' && !changed) return null
  return { content: editedContent, markEdited: kind === 'file' && changed }
}
