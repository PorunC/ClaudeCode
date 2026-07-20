import {
  shouldSkipHookDueToTrust as shouldSkipHookDueToTrustUseCase,
  type HookTrustDependencies,
} from '../application/hooks/hookTrust.js'
import { checkHasTrustDialogAccepted } from '../utils/config.js'
import { getIsNonInteractiveSession } from './state.js'

const dependencies: HookTrustDependencies = {
  isNonInteractiveSession: getIsNonInteractiveSession,
  hasAcceptedWorkspaceTrust: checkHasTrustDialogAccepted,
}

/**
 * Prevent hook execution before workspace trust in interactive sessions.
 * Non-interactive SDK sessions continue to treat trust as implicit.
 */
export function shouldSkipHookDueToTrust(): boolean {
  return shouldSkipHookDueToTrustUseCase(dependencies)
}
