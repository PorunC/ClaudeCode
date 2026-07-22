import { feature } from 'bun:bundle'
import {
  handleRemoteControlInboundMessage,
  type RemoteControlInboundContent,
  type RemoteControlInboundMessageHandler,
} from '../application/bridge/handleRemoteControlInboundMessage.js'
import {
  extractRemoteControlInboundMessageFields,
  loadRemoteControlInboundContentResolver,
  publishRemoteControlInboundPrompt,
} from '../infrastructure/bridge/remoteControlInboundMessages.js'
import { logForDebugging } from '../utils/debug.js'

/** Compose inbound bridge protocol, attachment IO, gates, queue, and logging. */
export const handleInteractiveRemoteControlInboundMessage:
  RemoteControlInboundMessageHandler = message =>
    handleRemoteControlInboundMessage(message, {
      extractFields: extractRemoteControlInboundMessageFields,
      loadContentResolver: loadRemoteControlInboundContentResolver,
      sanitizeContent(content) {
        if (feature('KAIROS_GITHUB_WEBHOOKS')) {
          /* eslint-disable @typescript-eslint/no-require-imports */
          const { sanitizeInboundWebhookContent } = require(
            '../bridge/webhookSanitizer.js'
          ) as typeof import('../bridge/webhookSanitizer.js')
          /* eslint-enable @typescript-eslint/no-require-imports */
          return sanitizeInboundWebhookContent(
            content,
          ) as RemoteControlInboundContent
        }
        return content
      },
      publishPrompt: publishRemoteControlInboundPrompt,
      onResolved(preview, uuid) {
        logForDebugging(
          `[bridge:repl] Injecting inbound user message: ${preview}${uuid ? ` uuid=${uuid}` : ''}`,
        )
      },
      onError(error) {
        logForDebugging(
          `[bridge:repl] handleInboundMessage failed: ${error}`,
          { level: 'error' },
        )
      },
    })
