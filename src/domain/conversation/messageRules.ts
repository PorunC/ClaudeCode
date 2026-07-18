import type {
  Message,
  NormalizedMessage,
  SystemCompactBoundaryMessage,
} from '../../types/message.js'

const HOOK_ATTACHMENT_TYPES = new Set([
  'hook_blocking_error',
  'hook_cancelled',
  'hook_error_during_execution',
  'hook_non_blocking_error',
  'hook_success',
  'hook_system_message',
  'hook_additional_context',
  'hook_stopped_continuation',
])

export type HookAttachmentMessage = {
  type: 'attachment'
  attachment: {
    type: string
    toolUseID: string
    hookEvent: string
    hookName?: string
  }
}

/** Return whether a message marks the start of a compacted conversation segment. */
export function isCompactBoundaryMessage(
  message: Message | NormalizedMessage,
): message is SystemCompactBoundaryMessage {
  return message?.type === 'system' && message.subtype === 'compact_boundary'
}

export function isHookAttachmentMessage<T extends { type: string }>(
  message: T,
): message is T & HookAttachmentMessage {
  return (
    message.type === 'attachment' &&
    typeof (message as { attachment?: unknown }).attachment === 'object' &&
    (message as { attachment: { type?: unknown } }).attachment !== null &&
    typeof (message as { attachment: { type?: unknown } }).attachment.type ===
      'string' &&
    HOOK_ATTACHMENT_TYPES.has(
      (message as { attachment: { type: string } }).attachment.type,
    )
  )
}
