import {
  buildPlanApprovalChoices,
  type BuildPlanApprovalChoicesInput,
  type PlanApprovalChoice,
} from '../../application/plans/buildPlanApprovalChoices.js'
import type { OptionWithDescription } from '../../components/CustomSelect/index.js'

export type PlanApprovalResponseValue =
  | 'yes-bypass-permissions'
  | 'yes-accept-edits'
  | 'yes-accept-edits-keep-context'
  | 'yes-default-keep-context'
  | 'yes-resume-auto-mode'
  | 'yes-auto-clear-context'
  | 'ultraplan'
  | 'no'

export type BuildPlanApprovalOptionViewModelsInput =
  BuildPlanApprovalChoicesInput & {
    onFeedbackChange(value: string): void
  }

function mapChoiceToOption(
  choice: PlanApprovalChoice,
  onFeedbackChange: (value: string) => void,
): OptionWithDescription<PlanApprovalResponseValue> {
  if (choice.kind === 'clearContext') {
    const usedLabel =
      choice.usedPercent !== null ? ` (${choice.usedPercent}% used)` : ''
    if (choice.mode === 'auto') {
      return {
        label: `Yes, clear context${usedLabel} and use auto mode`,
        value: 'yes-auto-clear-context',
      }
    }
    if (choice.mode === 'bypassPermissions') {
      return {
        label: `Yes, clear context${usedLabel} and bypass permissions`,
        value: 'yes-bypass-permissions',
      }
    }
    return {
      label: `Yes, clear context${usedLabel} and auto-accept edits`,
      value: 'yes-accept-edits',
    }
  }

  if (choice.kind === 'keepContext') {
    if (choice.mode === 'auto') {
      return {
        label: 'Yes, and use auto mode',
        value: 'yes-resume-auto-mode',
      }
    }
    if (choice.mode === 'bypassPermissions') {
      return {
        label: 'Yes, and bypass permissions',
        value: 'yes-accept-edits-keep-context',
      }
    }
    return {
      label: 'Yes, auto-accept edits',
      value: 'yes-accept-edits-keep-context',
    }
  }

  if (choice.kind === 'manualApproval') {
    return {
      label: 'Yes, manually approve edits',
      value: 'yes-default-keep-context',
    }
  }
  if (choice.kind === 'ultraplan') {
    return {
      label: 'No, refine with Ultraplan on Claude Code on the web',
      value: 'ultraplan',
    }
  }
  return {
    type: 'input',
    label: 'No, keep planning',
    value: 'no',
    placeholder: 'Tell Claude what to change',
    description: 'shift+tab to approve with this feedback',
    onChange: onFeedbackChange,
  }
}

/** Format semantic plan choices for the terminal Select presentation. */
export function buildPlanApprovalOptionViewModels(
  input: BuildPlanApprovalOptionViewModelsInput,
): OptionWithDescription<PlanApprovalResponseValue>[] {
  return buildPlanApprovalChoices(input).map(choice =>
    mapChoiceToOption(choice, input.onFeedbackChange),
  )
}
