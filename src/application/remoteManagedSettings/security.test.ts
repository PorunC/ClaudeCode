import { describe, expect, test } from 'bun:test'
import { checkManagedSettingsSecurity } from './security.js'

describe('remote managed settings security application', () => {
  test('does not ask for approval when no check is needed', async () => {
    let approvals = 0
    const events: string[] = []
    const result = await checkManagedSettingsSecurity(
      null,
      { env: { HTTPS_PROXY: 'https://proxy.example' } },
      {
        isInteractive: () => false,
        requestApproval: async () => {
          approvals += 1
          return true
        },
        trackEvent: event => events.push(event),
      },
    )

    expect(result).toBe('no_check_needed')
    expect(approvals).toBe(0)
    expect(events).toEqual([])
  })

  test('tracks an accepted decision before the prompt completes', async () => {
    const settings = { apiKeyHelper: 'helper' }
    const events: unknown[] = []
    const approved = await checkManagedSettingsSecurity(null, settings, {
      isInteractive: () => true,
      requestApproval: async (received, onDecision) => {
        events.push(['prompt', received])
        onDecision(true)
        events.push(['prompt-complete'])
        return true
      },
      trackEvent: event => events.push(['track', event]),
    })

    expect(approved).toBe('approved')
    expect(events).toEqual([
      ['track', 'shown'],
      ['prompt', settings],
      ['track', 'accepted'],
      ['prompt-complete'],
    ])
  })

  test('tracks a rejected decision before the prompt completes', async () => {
    const settings = { apiKeyHelper: 'helper' }
    const events: unknown[] = []
    const rejected = await checkManagedSettingsSecurity(null, settings, {
      isInteractive: () => true,
      requestApproval: async (_received, onDecision) => {
        events.push(['prompt'])
        onDecision(false)
        events.push(['prompt-complete'])
        return false
      },
      trackEvent: event => events.push(['track', event]),
    })

    expect(rejected).toBe('rejected')
    expect(events).toEqual([
      ['track', 'shown'],
      ['prompt'],
      ['track', 'rejected'],
      ['prompt-complete'],
    ])
  })
})
