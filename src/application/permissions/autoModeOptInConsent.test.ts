import { describe, expect, test } from 'bun:test'
import { createAutoModeOptInConsentUseCases } from './autoModeOptInConsent.js'

function createConsent(events: string[]) {
  return createAutoModeOptInConsentUseCases({
    trackShown: () => events.push('shown'),
    trackAccepted: () => events.push('accepted'),
    trackAcceptedAsDefault: () => events.push('accepted-default'),
    trackDeclined: () => events.push('declined'),
    persistAcceptance: () => events.push('persisted'),
    persistDefaultAcceptance: () => events.push('persisted-default'),
  })
}

describe('auto mode opt-in consent application flow', () => {
  test('records display and cycle-away decline independently', () => {
    const events: string[] = []
    const consent = createConsent(events)

    consent.recordShown()
    consent.recordDeclined()

    expect(events).toEqual(['shown', 'declined'])
  })

  test('tracks and persists session acceptance before completion', () => {
    const events: string[] = []
    const consent = createConsent(events)

    consent.accept(() => events.push('complete'))

    expect(events).toEqual(['accepted', 'persisted', 'complete'])
  })

  test('tracks and persists default acceptance before completion', () => {
    const events: string[] = []
    const consent = createConsent(events)

    consent.acceptAsDefault(() => events.push('complete'))

    expect(events).toEqual([
      'accepted-default',
      'persisted-default',
      'complete',
    ])
  })

  test('tracks an explicit decline before invoking its caller', () => {
    const events: string[] = []
    const consent = createConsent(events)

    consent.decline(() => events.push('decline-callback'))

    expect(events).toEqual(['declined', 'decline-callback'])
  })

  test('does not complete acceptance when persistence fails', () => {
    const events: string[] = []
    const failure = new Error('write failed')
    const consent = createAutoModeOptInConsentUseCases({
      trackShown: () => events.push('shown'),
      trackAccepted: () => events.push('accepted'),
      trackAcceptedAsDefault: () => events.push('accepted-default'),
      trackDeclined: () => events.push('declined'),
      persistAcceptance: () => {
        events.push('persisted')
        throw failure
      },
      persistDefaultAcceptance: () => events.push('persisted-default'),
    })

    expect(() => consent.accept(() => events.push('complete'))).toThrow(
      failure,
    )
    expect(events).toEqual(['accepted', 'persisted'])
  })
})
