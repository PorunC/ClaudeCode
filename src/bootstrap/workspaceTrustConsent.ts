import { createWorkspaceTrustConsentUseCases } from '../application/permissions/workspaceTrustConsent.js'
import { logEvent } from '../services/analytics/index.js'
import { saveCurrentProjectConfig } from '../utils/config.js'
import { setSessionTrustAccepted } from './state.js'
import { requestGracefulShutdown } from './sessionShutdown.js'

export const workspaceTrustConsent =
  createWorkspaceTrustConsentUseCases({
    trackShown: context => {
      logEvent('tengu_trust_dialog_shown', context)
    },
    trackAccepted: context => {
      logEvent('tengu_trust_dialog_accept', context)
    },
    acceptSessionTrust: () => {
      setSessionTrustAccepted(true)
    },
    // MCP approvals remain a separate flow immediately after workspace trust.
    persistProjectTrust: () => {
      saveCurrentProjectConfig(current => ({
        ...current,
        hasTrustDialogAccepted: true,
      }))
    },
    requestShutdown: exitCode => requestGracefulShutdown(exitCode),
  })
