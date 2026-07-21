import { createDevChannelConsentUseCases } from '../application/channels/devChannelConsent.js'
import { requestGracefulShutdown } from './sessionShutdown.js'

export const devChannelConsent = createDevChannelConsentUseCases({
  requestShutdown: exitCode => requestGracefulShutdown(exitCode),
})
