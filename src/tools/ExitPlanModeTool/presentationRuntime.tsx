import type React from 'react'
import {
  renderExitPlanModeRejectedMessage,
  renderExitPlanModeResultMessage,
  renderToolUseMessage,
  type ExitPlanModePresentationOutput,
  type ExitPlanModeRejectedInput,
} from '../../presentation/plans/ExitPlanModeResult.js'
import { getDisplayPath } from '../../utils/file.js'
import { getModeColor } from '../../utils/permissions/PermissionMode.js'
import { getPlan } from '../../utils/plans.js'

const presentationDependencies = {
  getDisplayPath,
  getPlan,
  getPlanModeColor: () => getModeColor('plan'),
}

export { renderToolUseMessage }

export function renderToolResultMessage(
  output: ExitPlanModePresentationOutput,
  progressMessagesForMessage: unknown[],
  options: unknown,
): React.ReactNode {
  return renderExitPlanModeResultMessage(
    output,
    progressMessagesForMessage,
    options,
    presentationDependencies,
  )
}

export function renderToolUseRejectedMessage(
  input: ExitPlanModeRejectedInput,
  options: unknown,
): React.ReactNode {
  return renderExitPlanModeRejectedMessage(
    input,
    options,
    presentationDependencies,
  )
}
