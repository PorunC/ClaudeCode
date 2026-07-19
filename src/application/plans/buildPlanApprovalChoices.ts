import {
  getPlanApprovalElevatedMode,
  type PlanApprovalElevatedMode,
  type PlanApprovalModeAvailability,
} from '../../domain/plans/planApprovalMode.js'

export type PlanApprovalChoice =
  | {
      kind: 'clearContext'
      mode: PlanApprovalElevatedMode
      usedPercent: number | null
    }
  | { kind: 'keepContext'; mode: PlanApprovalElevatedMode }
  | { kind: 'manualApproval' }
  | { kind: 'ultraplan' }
  | { kind: 'continuePlanning' }

export type BuildPlanApprovalChoicesInput = PlanApprovalModeAvailability & {
  showClearContext: boolean
  showUltraplan: boolean
  usedPercent: number | null
}

/** Build the ordered semantic choices shown by plan approval presentations. */
export function buildPlanApprovalChoices(
  input: BuildPlanApprovalChoicesInput,
): PlanApprovalChoice[] {
  const mode = getPlanApprovalElevatedMode(input)
  const choices: PlanApprovalChoice[] = []

  if (input.showClearContext) {
    choices.push({
      kind: 'clearContext',
      mode,
      usedPercent: input.usedPercent,
    })
  }
  choices.push({ kind: 'keepContext', mode })
  choices.push({ kind: 'manualApproval' })
  if (input.showUltraplan) choices.push({ kind: 'ultraplan' })
  choices.push({ kind: 'continuePlanning' })

  return choices
}
