import { describe, expect, test } from 'bun:test'
import { createManagedSettingsSecurityEventTracker } from './securityTelemetry.js'

describe('remote managed settings security telemetry infrastructure', () => {
  test('maps semantic decisions to the established analytics events', () => {
    const events: unknown[] = []
    const track = createManagedSettingsSecurityEventTracker(
      (eventName, metadata) => events.push([eventName, metadata]),
    )

    track('shown')
    track('accepted')
    track('rejected')

    expect(events).toEqual([
      ['tengu_managed_settings_security_dialog_shown', {}],
      ['tengu_managed_settings_security_dialog_accepted', {}],
      ['tengu_managed_settings_security_dialog_rejected', {}],
    ])
  })
})
