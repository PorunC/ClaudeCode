import {
  COMMAND_ARGS_TAG,
  COMMAND_NAME_TAG,
} from '../../constants/xml.js'
import {
  getUserMessageText,
  stripIdeContextTags,
} from '../../domain/conversation/messageText.js'
import { extractTag } from '../../shared/text/extractTag.js'

export type ResubmitMessage = Readonly<{
  type: string
  message?: unknown
}>

export type ResubmitText = {
  text: string
  mode: 'bash' | 'prompt'
}

export type UserMessageVisibilityInput = Readonly<{
  type: string
  isMeta?: boolean
  isVisibleInTranscriptOnly?: boolean
  origin?: { kind?: unknown }
}>

export type UserMessageVisibilityPolicy = Readonly<{
  shouldShowChannelMessages(): boolean
}>

/** Recover the editable input represented by a persisted user message. */
export function textForResubmit(
  message: ResubmitMessage,
): ResubmitText | null {
  const content = getUserMessageText(message)
  if (content === null) return null

  const bash = extractTag(content, 'bash-input')
  if (bash) return { text: bash, mode: 'bash' }

  const command = extractTag(content, COMMAND_NAME_TAG)
  if (command) {
    const args = extractTag(content, COMMAND_ARGS_TAG) ?? ''
    return { text: `${command} ${args}`, mode: 'prompt' }
  }

  return { text: stripIdeContextTags(content), mode: 'prompt' }
}

/** Decide whether a normalized message belongs in the current UI transcript. */
export function shouldShowUserMessage(
  message: UserMessageVisibilityInput,
  isTranscriptMode: boolean,
  policy: UserMessageVisibilityPolicy,
): boolean {
  if (message.type !== 'user') return true
  if (message.isMeta) {
    if (
      policy.shouldShowChannelMessages() &&
      message.origin?.kind === 'channel'
    ) {
      return true
    }
    return false
  }
  if (message.isVisibleInTranscriptOnly && !isTranscriptMode) return false
  return true
}
