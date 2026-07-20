import { describe, expect, test } from 'bun:test'
import * as legacy from '../utils/permissions/permissionSetup.js'
import * as composed from './autoModeGate.js'
import * as notificationComposition from './autoModeGateNotification.js'

describe('auto mode gate composition', () => {
  test('preserves every historical permission setup facade identity', () => {
    expect(legacy.getAutoModeEnabledState).toBe(
      composed.getAutoModeEnabledState,
    )
    expect(legacy.getAutoModeEnabledStateIfCached).toBe(
      composed.getAutoModeEnabledStateIfCached,
    )
    expect(legacy.hasAutoModeOptInAnySource).toBe(
      composed.hasAutoModeOptInAnySource,
    )
    expect(legacy.verifyAutoModeGateAccess).toBe(
      composed.verifyAutoModeGateAccess,
    )
    expect(legacy.getAutoModeUnavailableNotification).toBe(
      notificationComposition.getAutoModeUnavailableNotification,
    )
    expect(composed.getAutoModeUnavailableNotification).toBe(
      notificationComposition.getAutoModeUnavailableNotification,
    )
    expect(
      notificationComposition.getAutoModeUnavailableNotification.length,
    ).toBe(1)
    expect(
      notificationComposition.getAutoModeUnavailableNotification(
        'model',
        'ant',
      ),
    ).toBe('auto mode unavailable for this model · #claude-code-feedback')
  })
})
