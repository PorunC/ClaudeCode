import { feature } from 'bun:bundle'
import {
  acceptPlanWithClearContext as runAcceptPlanWithClearContext,
  type AcceptPlanWithClearContextDependencies,
  type AcceptPlanWithClearContextInput,
  type PendingPlanImplementation,
} from '../application/plans/acceptWithClearContext.js'
import {
  type AnalyticsMetadata_I_VERIFIED_THIS_IS_NOT_CODE_OR_FILEPATHS,
  logEvent,
} from '../services/analytics/index.js'
import { createPlanImplementationMessage } from '../infrastructure/plans/planImplementationMessage.js'
import { getCurrentSessionTranscriptPath } from '../infrastructure/session/sessionNamePersistence.js'
import { AGENT_TOOL_NAME } from '../tools/AgentTool/constants.js'
import { TEAM_CREATE_TOOL_NAME } from '../tools/TeamCreateTool/constants.js'
import { isAgentSwarmsEnabled } from '../utils/agentSwarmsEnabled.js'
import { isAutoModeGateEnabled } from '../utils/permissions/permissionSetup.js'
import { isPlanModeInterviewPhaseEnabled } from '../utils/planModeV2.js'
import { setHasExitedPlanMode } from './state.js'

/* eslint-disable @typescript-eslint/no-require-imports */
const autoModeStateModule = feature('TRANSCRIPT_CLASSIFIER')
  ? (require('../utils/permissions/autoModeState.js') as typeof import('../utils/permissions/autoModeState.js'))
  : null
/* eslint-enable @typescript-eslint/no-require-imports */

const verificationInstruction =
  undefined === 'true'
    ? `\n\nIMPORTANT: When you have finished implementing the plan, you MUST call the "VerifyPlanExecution" tool directly (NOT the ${AGENT_TOOL_NAME} tool or an agent) to trigger background verification.`
    : ''

const dependencies: AcceptPlanWithClearContextDependencies = {
  isAutoModeEnabled: outcome =>
    feature('TRANSCRIPT_CLASSIFIER')
      ? outcome === 'yes-auto-clear-context' && isAutoModeGateEnabled()
      : false,
  activateAutoMode: () => autoModeStateModule?.setAutoModeActive(true),
  recordPlanExit: event =>
    logEvent('tengu_plan_exit', {
      planLengthChars: event.planLengthChars,
      outcome:
        event.outcome as AnalyticsMetadata_I_VERIFIED_THIS_IS_NOT_CODE_OR_FILEPATHS,
      clearContext: true,
      interviewPhaseEnabled: isPlanModeInterviewPhaseEnabled(),
      planStructureVariant:
        event.planStructureVariant as AnalyticsMetadata_I_VERIFIED_THIS_IS_NOT_CODE_OR_FILEPATHS,
      hasFeedback: event.hasFeedback,
    }),
  getTranscriptPath: getCurrentSessionTranscriptPath,
  getTeamCreateToolName: () =>
    isAgentSwarmsEnabled() ? TEAM_CREATE_TOOL_NAME : undefined,
  verificationInstruction,
  markExitedPlanMode: () => setHasExitedPlanMode(true),
}

export type ClearContextInitialMessage = Omit<
  PendingPlanImplementation,
  'content' | 'planContent'
> & {
  message: ReturnType<typeof createPlanImplementationMessage>
}

export type ClearContextPlanAcceptanceInput = Omit<
  AcceptPlanWithClearContextInput,
  'setPendingPlanImplementation'
> & {
  setPendingInitialMessage(message: ClearContextInitialMessage): void
}

export type ClearContextPlanAcceptanceComposition = {
  application: AcceptPlanWithClearContextDependencies
  createImplementationMessage: typeof createPlanImplementationMessage
}

/** Bind runtime adapters without exposing message construction to React. */
export function createClearContextPlanAcceptance(
  composition: ClearContextPlanAcceptanceComposition,
): (input: ClearContextPlanAcceptanceInput) => void {
  return input => {
    const { setPendingInitialMessage, ...applicationInput } = input
    runAcceptPlanWithClearContext(composition.application, {
      ...applicationInput,
      setPendingPlanImplementation: pending =>
        setPendingInitialMessage({
          message: composition.createImplementationMessage(
            pending.content,
            pending.planContent,
          ),
          clearContext: pending.clearContext,
          mode: pending.mode,
          allowedPrompts: pending.allowedPrompts,
        }),
    })
  }
}

export const acceptPlanWithClearContext = createClearContextPlanAcceptance({
  application: dependencies,
  createImplementationMessage: createPlanImplementationMessage,
})
