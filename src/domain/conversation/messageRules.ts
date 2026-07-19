import type {
  Message,
  NormalizedAssistantMessage,
  NormalizedMessage,
  NormalizedUserMessage,
  SystemCompactBoundaryMessage,
  SystemLocalCommandMessage,
  UserMessage,
} from '../../types/message.js'
import {
  INTERRUPT_MESSAGE_FOR_TOOL_USE,
  NO_CONTENT_MESSAGE,
  SYNTHETIC_MESSAGES,
} from './messageText.js'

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

type ToolUseBlock = {
  type: 'tool_use'
  id: string
  name: string
  [key: string]: unknown
}

type ToolResultBlock = {
  type: 'tool_result'
  tool_use_id: string
  [key: string]: unknown
}

export function isToolResultBlock(value: unknown): value is ToolResultBlock {
  return (
    typeof value === 'object' &&
    value !== null &&
    (value as ToolResultBlock).type === 'tool_result' &&
    typeof (value as ToolResultBlock).tool_use_id === 'string'
  )
}

export function hasToolResultContent(content: unknown): boolean {
  return Array.isArray(content) && content.some(isToolResultBlock)
}

export type ToolUseRequestMessage = NormalizedAssistantMessage & {
  message: { content: [ToolUseBlock] }
}

export type ToolUseResultMessage = NormalizedUserMessage & {
  message: { content: [ToolResultBlock] }
}

export type ToolReferenceBlock = {
  type: 'tool_reference'
  [key: string]: unknown
}

/** Recognize beta tool-reference blocks without depending on SDK beta types. */
export function isToolReferenceBlock(
  value: unknown,
): value is ToolReferenceBlock {
  return (
    typeof value === 'object' &&
    value !== null &&
    'type' in value &&
    (value as { type: unknown }).type === 'tool_reference'
  )
}

/** Return whether a message marks the start of a compacted conversation segment. */
export function isCompactBoundaryMessage(
  message: Message | NormalizedMessage,
): message is SystemCompactBoundaryMessage {
  return message?.type === 'system' && message.subtype === 'compact_boundary'
}

export function isSystemLocalCommandMessage(
  message: Message,
): message is SystemLocalCommandMessage {
  return message.type === 'system' && message.subtype === 'local_command'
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

export function isHumanTurn(message: Message): message is UserMessage {
  // tool_result messages share type: 'user' with human turns; checking the
  // discriminant avoids counting meta and tool-result messages as user input.
  return (
    message.type === 'user' &&
    !message.isMeta &&
    message.toolUseResult === undefined
  )
}

export function isSyntheticMessage(message: Message): boolean {
  return (
    message.type !== 'progress' &&
    message.type !== 'attachment' &&
    message.type !== 'system' &&
    Array.isArray(message.message.content) &&
    message.message.content[0]?.type === 'text' &&
    SYNTHETIC_MESSAGES.has(message.message.content[0].text)
  )
}

export function isNotEmptyMessage(message: Message): boolean {
  if (
    message.type === 'progress' ||
    message.type === 'attachment' ||
    message.type === 'system'
  ) {
    return true
  }

  if (typeof message.message.content === 'string') {
    return message.message.content.trim().length > 0
  }

  if (message.message.content.length === 0) {
    return false
  }

  if (message.message.content.length > 1) {
    return true
  }

  if (message.message.content[0]!.type !== 'text') {
    return true
  }

  return (
    message.message.content[0]!.text.trim().length > 0 &&
    message.message.content[0]!.text !== NO_CONTENT_MESSAGE &&
    message.message.content[0]!.text !== INTERRUPT_MESSAGE_FOR_TOOL_USE
  )
}

export function isToolUseRequestMessage(
  message: Message,
): message is ToolUseRequestMessage {
  return (
    message.type === 'assistant' &&
    // stop_reason === 'tool_use' is not reliably present.
    message.message.content.some(content => content.type === 'tool_use')
  )
}

export function isToolUseResultMessage(
  message: Message,
): message is ToolUseResultMessage {
  return (
    message.type === 'user' &&
    ((Array.isArray(message.message.content) &&
      message.message.content[0]?.type === 'tool_result') ||
      Boolean(message.toolUseResult))
  )
}

export function isThinkingMessage(message: Message): boolean {
  if (message.type !== 'assistant') return false
  if (!Array.isArray(message.message.content)) return false
  return message.message.content.every(
    block => block.type === 'thinking' || block.type === 'redacted_thinking',
  )
}
