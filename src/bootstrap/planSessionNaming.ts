import {
  autoNameSessionFromPlan as runAutoNameSessionFromPlan,
  type AutoNameSessionFromPlanDependencies,
  type AutoNameSessionFromPlanUseCase,
} from '../application/session/autoNameSessionFromPlan.js'
import { createUserMessage } from '../infrastructure/messages/createUserMessage.js'
import {
  getCurrentSessionTranscriptPath,
  getStoredSessionTitle,
  persistCustomSessionTitle,
  persistSessionAgentName,
} from '../infrastructure/session/sessionNamePersistence.js'
import { logError } from '../utils/log.js'
import { getSettings_DEPRECATED } from '../utils/settings/settings.js'
import { generateSessionName } from './sessionNameGeneration.js'
import { getSessionId, isSessionPersistenceDisabled } from './state.js'

export type PlanSessionNamingPolicyDependencies = {
  isPersistenceDisabled(): boolean
  getCleanupPeriodDays(): number | undefined
}

const policyDependencies: PlanSessionNamingPolicyDependencies = {
  isPersistenceDisabled: isSessionPersistenceDisabled,
  getCleanupPeriodDays: () => getSettings_DEPRECATED()?.cleanupPeriodDays,
}

export function isPlanSessionAutoNamingEnabled(
  policy: PlanSessionNamingPolicyDependencies = policyDependencies,
): boolean {
  return !policy.isPersistenceDisabled() && policy.getCleanupPeriodDays() !== 0
}

const dependencies: AutoNameSessionFromPlanDependencies = {
  isAutoNamingEnabled: isPlanSessionAutoNamingEnabled,
  hasCurrentTitle: () => Boolean(getStoredSessionTitle(getSessionId())),
  generateName: planText =>
    generateSessionName(
      [createUserMessage({ content: planText })],
      new AbortController().signal,
    ),
  getPersistenceTarget: () => ({
    sessionId: getSessionId(),
    transcriptPath: getCurrentSessionTranscriptPath(),
  }),
  persistCustomTitle: (target, name) =>
    persistCustomSessionTitle(target, name, 'auto'),
  persistAgentName: (target, name) =>
    persistSessionAgentName(target, name, 'auto'),
  reportFailure: logError,
}

/** Runtime-composed plan auto-naming use case for presentation callers. */
export const autoNameSessionFromPlan: AutoNameSessionFromPlanUseCase = input =>
  runAutoNameSessionFromPlan(dependencies, input)
