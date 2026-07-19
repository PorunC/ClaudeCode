import {
  roughTokenCountEstimationForMessage as estimateMessage,
  roughTokenCountEstimationForMessages as estimateMessages,
  type RoughTokenMessage,
} from '../application/context/roughTokenEstimation.js'
import type { Attachment } from '../utils/attachments.js'
import { normalizeAttachmentForAPI } from './attachmentNormalization.js'
import { jsonStringify } from '../utils/slowOperations.js'

const dependencies = {
  stringify: jsonStringify,
  normalizeAttachment: normalizeAttachmentForAPI,
}

/** Bind restored attachment projection and slow-operation serialization. */
export function roughTokenCountEstimationForMessage(
  message: RoughTokenMessage<Attachment>,
): number {
  return estimateMessage(message, dependencies)
}

export function roughTokenCountEstimationForMessages(
  messages: readonly RoughTokenMessage<Attachment>[],
): number {
  return estimateMessages(messages, dependencies)
}
