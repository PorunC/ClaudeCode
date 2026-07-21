import { describe, expect, test } from 'bun:test'
import { createLoadAuthStatusUseCase } from './loadAuthStatus.js'

describe('auth status application loading', () => {
  test('loads account and provider snapshots sequentially', () => {
    const events: string[] = []
    const account = {
      accountInfo: { subscription: 'Pro' },
      isDemo: false,
    }
    const apiProvider = {
      apiProvider: 'bedrock' as const,
      awsRegion: 'us-east-1',
    }
    const loadAuthStatus = createLoadAuthStatusUseCase({
      loadAccountStatus: () => {
        events.push('account')
        return account
      },
      loadAPIProviderStatus: () => {
        events.push('provider')
        return apiProvider
      },
    })

    expect(loadAuthStatus()).toEqual({ account, apiProvider })
    expect(events).toEqual(['account', 'provider'])
  })

  test('preserves account reader failures without reading the provider', () => {
    const failure = new Error('account status failed')
    const events: string[] = []
    const loadAuthStatus = createLoadAuthStatusUseCase({
      loadAccountStatus: () => {
        events.push('account')
        throw failure
      },
      loadAPIProviderStatus: () => {
        events.push('provider')
        return { apiProvider: 'firstParty' }
      },
    })

    expect(() => loadAuthStatus()).toThrow(failure)
    expect(events).toEqual(['account'])
  })
})
