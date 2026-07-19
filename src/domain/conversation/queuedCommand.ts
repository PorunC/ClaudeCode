import type { MessageOrigin } from '../../types/message.js'
import { wrapCommandText } from './messageOriginText.js'

export type QueuedCommandContentBlock = Readonly<{
  type: string
  text?: string
}>

export type QueuedCommandInput = Readonly<{
  prompt: string | ReadonlyArray<QueuedCommandContentBlock>
  source_uuid?: string
  commandMode?: string
  origin?: MessageOrigin
  isMeta?: boolean
}>

export type QueuedCommandProjection = Readonly<{
  content: string | QueuedCommandContentBlock[]
  origin: MessageOrigin | undefined
  uuid: string | undefined
  isMeta: true | undefined
}>

/** Project a queued command without constructing a persisted message envelope. */
export function projectQueuedCommand(
  input: QueuedCommandInput,
): QueuedCommandProjection {
  const origin =
    input.origin ??
    (input.commandMode === 'task-notification'
      ? { kind: 'task-notification' }
      : undefined)
  const isMeta = origin !== undefined || input.isMeta ? true : undefined

  if (Array.isArray(input.prompt)) {
    const text = input.prompt
      .filter(block => block.type === 'text')
      .map(block => block.text as string)
      .join('\n')
    const images = input.prompt.filter(block => block.type === 'image')

    return {
      content: [
        { type: 'text', text: wrapCommandText(text, origin) },
        ...images,
      ],
      origin,
      uuid: input.source_uuid,
      isMeta,
    }
  }

  return {
    content: wrapCommandText(String(input.prompt), origin),
    origin,
    uuid: input.source_uuid,
    isMeta,
  }
}
