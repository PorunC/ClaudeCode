import { randomUUID } from 'crypto'
import type { AttachmentMessage } from '../../types/message.js'

/** Construct the persisted envelope for an attachment payload. */
export function createAttachmentMessage(
  attachment: unknown,
): AttachmentMessage {
  return {
    attachment,
    type: 'attachment',
    uuid: randomUUID(),
    timestamp: new Date().toISOString(),
  }
}
