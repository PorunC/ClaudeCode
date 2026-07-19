import type { ContentBlockParam } from '@anthropic-ai/sdk/resources/index.mjs'
import {
  projectQueuedCommand,
  type QueuedCommandInput,
} from '../domain/conversation/queuedCommand.js'
import { wrapMessagesInSystemReminder } from '../domain/conversation/systemReminder.js'
import { createUserMessage } from '../infrastructure/messages/createUserMessage.js'
import type { UserMessage } from '../types/message.js'

/** Construct the persisted model-only message for a queued command attachment. */
export function getQueuedCommandMessages(
  input: QueuedCommandInput,
): UserMessage[] {
  const projection = projectQueuedCommand(input)
  return wrapMessagesInSystemReminder([
    createUserMessage({
      content: projection.content as string | ContentBlockParam[],
      isMeta: projection.isMeta,
      origin: projection.origin,
      uuid: projection.uuid,
    }),
  ])
}
