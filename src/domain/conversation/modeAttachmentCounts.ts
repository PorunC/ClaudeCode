import type { Message } from '../../types/message.js'
import { hasToolResultContent } from './messageRules.js'

export type ModeAttachmentTurnCount = {
  turnCount: number
  foundAttachment: boolean
}

function getAttachmentType(message: Message | undefined): string | undefined {
  if (message?.type !== 'attachment') return undefined
  const attachment = (message as Message & {
    attachment?: { type?: unknown }
  }).attachment
  return typeof attachment?.type === 'string' ? attachment.type : undefined
}

/** Count human turns since the most recent plan-mode reminder. */
export function getPlanModeAttachmentTurnCount(
  messages: readonly Message[],
): ModeAttachmentTurnCount {
  let turnCount = 0
  let foundAttachment = false

  // Tool rounds can call attachment collection repeatedly. Count only human
  // turns so a long tool loop does not consume the reminder interval.
  for (let i = messages.length - 1; i >= 0; i--) {
    const message = messages[i]

    if (
      message?.type === 'user' &&
      !message.isMeta &&
      !hasToolResultContent(message.message.content)
    ) {
      turnCount++
    } else if (
      getAttachmentType(message) === 'plan_mode' ||
      getAttachmentType(message) === 'plan_mode_reentry'
    ) {
      foundAttachment = true
      break
    }
  }

  return { turnCount, foundAttachment }
}

/** Count plan-mode reminders since the most recent plan-mode exit. */
export function countPlanModeAttachmentsSinceLastExit(
  messages: readonly Message[],
): number {
  let count = 0
  for (let i = messages.length - 1; i >= 0; i--) {
    const message = messages[i]
    const type = getAttachmentType(message)
    if (type === 'plan_mode_exit') break
    if (type === 'plan_mode') count++
  }
  return count
}

/** Count human turns since the most recent auto-mode reminder. */
export function getAutoModeAttachmentTurnCount(
  messages: readonly Message[],
): ModeAttachmentTurnCount {
  let turnCount = 0
  let foundAttachment = false

  // Auto mode follows the same human-turn semantics as plan mode, but an
  // auto-mode exit also resets the search window.
  for (let i = messages.length - 1; i >= 0; i--) {
    const message = messages[i]

    if (
      message?.type === 'user' &&
      !message.isMeta &&
      !hasToolResultContent(message.message.content)
    ) {
      turnCount++
    } else if (getAttachmentType(message) === 'auto_mode') {
      foundAttachment = true
      break
    } else if (getAttachmentType(message) === 'auto_mode_exit') {
      break
    }
  }

  return { turnCount, foundAttachment }
}

/** Count auto-mode reminders since the most recent auto-mode exit. */
export function countAutoModeAttachmentsSinceLastExit(
  messages: readonly Message[],
): number {
  let count = 0
  for (let i = messages.length - 1; i >= 0; i--) {
    const message = messages[i]
    const type = getAttachmentType(message)
    if (type === 'auto_mode_exit') break
    if (type === 'auto_mode') count++
  }
  return count
}
