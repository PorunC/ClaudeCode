import { describe, expect, test } from 'bun:test'
import {
  assessManagedSettingsSecurity,
  extractDangerousSettings,
  hasDangerousSettingsChanged,
} from './security.js'

describe('remote managed settings security domain', () => {
  test('extracts dangerous shell, environment, and hook settings', () => {
    expect(
      extractDangerousSettings({
        apiKeyHelper: 'helper',
        env: {
          AWS_REGION: 'us-east-1',
          HTTPS_PROXY: 'https://proxy.example',
        },
        hooks: { PreToolUse: [] },
      }),
    ).toEqual({
      shellSettings: { apiKeyHelper: 'helper' },
      envVars: { HTTPS_PROXY: 'https://proxy.example' },
      hasHooks: true,
      hooks: { PreToolUse: [] },
    })
  })

  test('detects additions and changes without flagging unchanged values', () => {
    expect(hasDangerousSettingsChanged(null, { apiKeyHelper: 'helper' })).toBe(
      true,
    )
    expect(
      hasDangerousSettingsChanged(
        { apiKeyHelper: 'helper' },
        { apiKeyHelper: 'helper' },
      ),
    ).toBe(false)
    expect(
      hasDangerousSettingsChanged(
        { apiKeyHelper: 'old' },
        { apiKeyHelper: 'new' },
      ),
    ).toBe(true)
  })

  test('requires approval only for interactive dangerous changes', () => {
    const settings = { env: { HTTPS_PROXY: 'https://proxy.example' } }

    expect(assessManagedSettingsSecurity(null, settings, true)).toBe(
      'approval_required',
    )
    expect(assessManagedSettingsSecurity(null, settings, false)).toBe(
      'no_check_needed',
    )
    expect(assessManagedSettingsSecurity(null, { env: { AWS_REGION: 'x' } }, true)).toBe(
      'no_check_needed',
    )
  })
})
