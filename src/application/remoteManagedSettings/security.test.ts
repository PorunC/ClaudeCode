import { describe, expect, test } from 'bun:test'
import { checkManagedSettingsSecurity } from './security.js'

describe('remote managed settings security application', () => {
  test('does not ask for approval when no check is needed', async () => {
    let approvals = 0
    const result = await checkManagedSettingsSecurity(
      null,
      { env: { HTTPS_PROXY: 'https://proxy.example' } },
      {
        isInteractive: () => false,
        requestApproval: async () => {
          approvals += 1
          return true
        },
      },
    )

    expect(result).toBe('no_check_needed')
    expect(approvals).toBe(0)
  })

  test('maps the injected approval response to the public result', async () => {
    const settings = { apiKeyHelper: 'helper' }
    const approved = await checkManagedSettingsSecurity(null, settings, {
      isInteractive: () => true,
      requestApproval: async received => received === settings,
    })
    const rejected = await checkManagedSettingsSecurity(null, settings, {
      isInteractive: () => true,
      requestApproval: async () => false,
    })

    expect(approved).toBe('approved')
    expect(rejected).toBe('rejected')
  })
})
