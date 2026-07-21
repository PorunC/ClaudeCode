import { createAutoModeOptInConsentUseCases } from '../application/permissions/autoModeOptInConsent.js'
import { logEvent } from '../services/analytics/index.js'
import { updateSettingsForSource } from '../utils/settings/settings.js'
import { requestGracefulShutdown } from './sessionShutdown.js'

export const autoModeOptInConsent =
  createAutoModeOptInConsentUseCases({
    trackShown: () => {
      logEvent('tengu_auto_mode_opt_in_dialog_shown', {})
    },
    trackAccepted: () => {
      logEvent('tengu_auto_mode_opt_in_dialog_accept', {})
    },
    trackAcceptedAsDefault: () => {
      logEvent('tengu_auto_mode_opt_in_dialog_accept_default', {})
    },
    trackDeclined: () => {
      logEvent('tengu_auto_mode_opt_in_dialog_decline', {})
    },
    persistAcceptance: () => {
      updateSettingsForSource('userSettings', {
        skipAutoPermissionPrompt: true,
      })
    },
    persistDefaultAcceptance: () => {
      updateSettingsForSource('userSettings', {
        skipAutoPermissionPrompt: true,
        permissions: {
          defaultMode: 'auto',
        },
      })
    },
  })

export function declineAutoModeAtStartup(): void {
  requestGracefulShutdown(1)
}
