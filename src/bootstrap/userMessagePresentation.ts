import { feature } from 'bun:bundle'
import type {
  NormalizedMessage,
  UserMessage,
} from '../types/message.js'
import {
  shouldShowUserMessage as shouldShowUserMessageCore,
  textForResubmit as textForResubmitCore,
  type ResubmitText,
  type UserMessageVisibilityPolicy,
} from '../presentation/messages/userMessageRules.js'

const userMessageVisibilityPolicy: UserMessageVisibilityPolicy = {
  shouldShowChannelMessages() {
    if (feature('KAIROS') || feature('KAIROS_CHANNELS')) return true
    return false
  },
}

export const textForResubmit: (
  message: UserMessage,
) => ResubmitText | null = textForResubmitCore

/** Bind compile-time channel gates to the pure presentation visibility rule. */
export function shouldShowUserMessage(
  message: NormalizedMessage,
  isTranscriptMode: boolean,
): boolean {
  return shouldShowUserMessageCore(
    message,
    isTranscriptMode,
    userMessageVisibilityPolicy,
  )
}
