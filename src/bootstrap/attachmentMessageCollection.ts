import {
  collectAttachmentMessages,
  type AttachmentDescriptor,
} from '../application/conversation/collectAttachmentMessages.js'
import { createAttachmentMessage } from '../infrastructure/messages/createAttachmentMessage.js'
import {
  logEvent,
  type AnalyticsMetadata_I_VERIFIED_THIS_IS_NOT_CODE_OR_FILEPATHS,
} from '../services/analytics/index.js'
import type { AttachmentMessage } from '../types/message.js'

/** Bind attachment collection policy to turn telemetry and message envelopes. */
export async function* collectAttachmentMessagesForTurn<
  Attachment extends AttachmentDescriptor,
>(
  collectAttachments: () => Promise<readonly Attachment[]>,
): AsyncGenerator<AttachmentMessage, void> {
  yield* collectAttachmentMessages<Attachment, AttachmentMessage>({
    collectAttachments,
    reportAttachmentTypes(types) {
      logEvent('tengu_attachments', {
        attachment_types:
          types as AnalyticsMetadata_I_VERIFIED_THIS_IS_NOT_CODE_OR_FILEPATHS,
      })
    },
    createMessage: createAttachmentMessage,
  })
}
