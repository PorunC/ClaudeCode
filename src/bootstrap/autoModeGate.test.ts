import { describe, expect, test } from 'bun:test'
import * as presentation from '../presentation/permissions/autoModeGateNotification.js'
import * as legacy from '../utils/permissions/permissionSetup.js'
import * as composed from './autoModeGate.js'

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
      presentation.getAutoModeUnavailableNotification,
    )
    expect(composed.getAutoModeUnavailableNotification).toBe(
      presentation.getAutoModeUnavailableNotification,
    )
  })
})
