import { describe, expect, test } from 'bun:test'
import { createBypassPermissionsConsentUseCases } from './bypassPermissionsConsent.js'

function createConsent(events: string[]) {
  return createBypassPermissionsConsentUseCases({
    trackShown: () => events.push('shown'),
    trackAccepted: () => events.push('accepted'),
    persistAcceptance: () => events.push('persisted'),
    requestShutdown: code => events.push(`shutdown:${code}`),
  })
}

describe('bypass permissions consent application flow', () => {
  test('records display independently from user decisions', () => {
    const events: string[] = []
    const consent = createConsent(events)

    consent.recordShown()

    expect(events).toEqual(['shown'])
  })

  test('tracks and persists acceptance before completing setup', () => {
    const events: string[] = []
    const consent = createConsent(events)

    consent.accept(() => events.push('complete'))

    expect(events).toEqual(['accepted', 'persisted', 'complete'])
  })

  test('preserves decline and cancellation exit codes', () => {
    const events: string[] = []
    const consent = createConsent(events)

    consent.decline()
    consent.cancel()

    expect(events).toEqual(['shutdown:1', 'shutdown:0'])
  })

  test('does not complete setup when persistence fails', () => {
    const events: string[] = []
    const failure = new Error('write failed')
    const consent = createBypassPermissionsConsentUseCases({
      trackShown: () => events.push('shown'),
      trackAccepted: () => events.push('accepted'),
      persistAcceptance: () => {
        events.push('persisted')
        throw failure
      },
      requestShutdown: code => events.push(`shutdown:${code}`),
    })

    expect(() => consent.accept(() => events.push('complete'))).toThrow(
      failure,
    )
    expect(events).toEqual(['accepted', 'persisted'])
  })
})
