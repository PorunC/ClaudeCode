export const AGENT_AUTO_BACKGROUND_DELAY_MS = 120_000

export type AgentBackgroundRequest = {
  explicitlyRequested: boolean
  definitionRequestsBackground: boolean
  backgroundTasksDisabled: boolean
}

export type AgentAsyncDecisionInput = AgentBackgroundRequest & {
  coordinatorMode: boolean
  forkSubagentEnabled: boolean
  assistantForceAsync: boolean
  proactiveActive: boolean
}

/** Whether the agent result should be reported as an asynchronous task. */
export function isAgentBackgroundRequested(
  input: AgentBackgroundRequest,
): boolean {
  return (
    !input.backgroundTasksDisabled &&
    (input.explicitlyRequested || input.definitionRequestsBackground)
  )
}

/** Decide whether an agent must use the background lifecycle. */
export function shouldRunAgentAsync(
  input: AgentAsyncDecisionInput,
): boolean {
  return (
    !input.backgroundTasksDisabled &&
    (input.explicitlyRequested ||
      input.definitionRequestsBackground ||
      input.coordinatorMode ||
      input.forkSubagentEnabled ||
      input.assistantForceAsync ||
      input.proactiveActive)
  )
}

/** Resolve the auto-background delay from already-evaluated rollout inputs. */
export function resolveAgentAutoBackgroundMs(input: {
  environmentEnabled: boolean
  rolloutEnabled: boolean
}): number {
  return input.environmentEnabled || input.rolloutEnabled
    ? AGENT_AUTO_BACKGROUND_DELAY_MS
    : 0
}
