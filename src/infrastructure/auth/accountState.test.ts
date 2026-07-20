import { expect, test } from 'bun:test'
import type { GlobalConfig } from '../../utils/config.js'
import { clearPersistedAccountState } from './accountState.js'

test('account-state adapter persists the pure logout transition', () => {
  const current = {
    hasCompletedOnboarding: true,
    subscriptionNoticeCount: 3,
    hasAvailableSubscription: true,
    customApiKeyResponses: { approved: ['key'] },
    oauthAccount: { emailAddress: 'user@example.com' },
  } as GlobalConfig
  let persisted: GlobalConfig | undefined

  clearPersistedAccountState(true, update => {
    persisted = update(current)
  })

  expect(persisted).toMatchObject({
    hasCompletedOnboarding: false,
    subscriptionNoticeCount: 0,
    hasAvailableSubscription: false,
    customApiKeyResponses: { approved: [] },
    oauthAccount: undefined,
  })
})
