import { createBypassPermissionsConsentUseCases } from '../application/permissions/bypassPermissionsConsent.js'
import { logEvent } from '../services/analytics/index.js'
import { updateSettingsForSource } from '../utils/settings/settings.js'
import { requestGracefulShutdown } from './sessionShutdown.js'

export const bypassPermissionsConsent =
  createBypassPermissionsConsentUseCases({
    trackShown: () => {
      logEvent('tengu_bypass_permissions_mode_dialog_shown', {})
    },
    trackAccepted: () => {
      logEvent('tengu_bypass_permissions_mode_dialog_accept', {})
    },
    persistAcceptance: () => {
      updateSettingsForSource('userSettings', {
        skipDangerousModePermissionPrompt: true,
      })
    },
    requestShutdown: exitCode => requestGracefulShutdown(exitCode),
  })
