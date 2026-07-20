export type LogoutAccountState = {
  hasCompletedOnboarding?: boolean
  subscriptionNoticeCount?: number
  hasAvailableSubscription?: boolean
  customApiKeyResponses?: {
    approved?: string[]
    rejected?: string[]
  }
  oauthAccount?: unknown
}

/** Apply the account-state transition that follows a successful logout. */
export function clearLoggedOutAccountState<
  State extends LogoutAccountState,
>(current: State, clearOnboarding: boolean): State {
  const updated = { ...current } as State
  if (clearOnboarding) {
    updated.hasCompletedOnboarding = false
    updated.subscriptionNoticeCount = 0
    updated.hasAvailableSubscription = false
    if (updated.customApiKeyResponses?.approved) {
      updated.customApiKeyResponses = {
        ...updated.customApiKeyResponses,
        approved: [],
      }
    }
  }
  updated.oauthAccount = undefined
  return updated
}
