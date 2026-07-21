import { describe, expect, test } from 'bun:test'
import { createDevChannelConsentUseCases } from './devChannelConsent.js'

describe('development channel consent application flow', () => {
  test('accepts without requesting process shutdown', () => {
    const events: string[] = []
    const consent = createDevChannelConsentUseCases({
      requestShutdown: code => events.push(`shutdown:${code}`),
    })

    consent.accept(() => events.push('accept'))

    expect(events).toEqual(['accept'])
  })

  test('preserves explicit exit and cancellation exit codes', () => {
    const exitCodes: number[] = []
    const consent = createDevChannelConsentUseCases({
      requestShutdown: code => exitCodes.push(code),
    })

    consent.exit()
    consent.cancel()

    expect(exitCodes).toEqual([1, 0])
  })
})
