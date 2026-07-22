import type { ClaudeOAuthControlSession } from './runClaudeAuthenticateControlFlow.js'

export type ClaudeOAuthManualCode = {
  authorizationCode: string
  state: string
}

export type ClaudeOAuthManualCodeService = {
  handleManualAuthCodeInput(input: ClaudeOAuthManualCode): void
}

export type ClaudeOAuthCompletionControlOutcome =
  | { type: 'scheduled' }
  | { type: 'no-active-flow' }

/** Submit an optional manual code and observe OAuth completion without blocking. */
export function observeClaudeOAuthCompletion<
  TService extends ClaudeOAuthManualCodeService,
  TAccount,
>(input: {
  session: ClaudeOAuthControlSession<TService>
  manualCode?: ClaudeOAuthManualCode
  readAccount(): TAccount
  onSuccess(account: TAccount): void
  onFailure(error: unknown): void
}): ClaudeOAuthCompletionControlOutcome {
  const active = input.session.getActiveFlow()
  if (!active) return { type: 'no-active-flow' }

  if (input.manualCode) {
    active.service.handleManualAuthCodeInput(input.manualCode)
  }

  // The stdin reader is serial, so completion must remain detached.
  void active.flow.then(
    () => input.onSuccess(input.readAccount()),
    error => input.onFailure(error),
  )
  return { type: 'scheduled' }
}
