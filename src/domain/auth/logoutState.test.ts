import { describe, expect, test } from 'bun:test'
import { clearLoggedOutAccountState } from './logoutState.js'

describe('logout account state rules', () => {
  test('always clears OAuth identity while preserving onboarding state by default', () => {
    const current = {
      hasCompletedOnboarding: true,
      subscriptionNoticeCount: 4,
      hasAvailableSubscription: true,
      customApiKeyResponses: { approved: ['key'], rejected: ['old'] },
      oauthAccount: { emailAddress: 'user@example.com' },
      unrelated: 'preserved',
    }

    expect(clearLoggedOutAccountState(current, false)).toEqual({
      ...current,
      oauthAccount: undefined,
    })
  })

  test('clears onboarding counters and approved custom keys when requested', () => {
    const current = {
      hasCompletedOnboarding: true,
      subscriptionNoticeCount: 4,
      hasAvailableSubscription: true,
      customApiKeyResponses: { approved: ['key'], rejected: ['old'] },
      oauthAccount: { emailAddress: 'user@example.com' },
    }

    expect(clearLoggedOutAccountState(current, true)).toEqual({
      hasCompletedOnboarding: false,
      subscriptionNoticeCount: 0,
      hasAvailableSubscription: false,
      customApiKeyResponses: { approved: [], rejected: ['old'] },
      oauthAccount: undefined,
    })
  })

  test('does not create a custom-key object when no approved keys existed', () => {
    const current = {
      customApiKeyResponses: { rejected: ['old'] },
      oauthAccount: { emailAddress: 'user@example.com' },
    }

    expect(clearLoggedOutAccountState(current, true)).toEqual({
      hasCompletedOnboarding: false,
      subscriptionNoticeCount: 0,
      hasAvailableSubscription: false,
      customApiKeyResponses: { rejected: ['old'] },
      oauthAccount: undefined,
    })
  })
})
