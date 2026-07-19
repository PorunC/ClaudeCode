import {
  buildUserContextReminder,
  type RequestContext,
} from '../domain/context/requestContextProjection.js'
import { createUserMessage } from '../infrastructure/messages/createUserMessage.js'
import type { Message } from '../types/message.js'

/** Bind request-context projection to the runtime message envelope and test gate. */
export function prependUserContext(
  messages: Message[],
  context: RequestContext,
): Message[] {
  if (process.env.NODE_ENV === 'test') {
    return messages
  }

  const content = buildUserContextReminder(context)
  if (content === null) {
    return messages
  }

  return [createUserMessage({ content, isMeta: true }), ...messages]
}
