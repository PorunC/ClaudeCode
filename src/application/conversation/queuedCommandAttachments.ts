import { extractTextContent } from '../../domain/conversation/messageText.js'
import type { QueuedCommand } from '../../types/textInputTypes.js'

type QueuedCommandContentBlock = Exclude<QueuedCommand['value'], string>[number]

export type QueuedCommandAttachment = {
  type: 'queued_command'
  prompt: QueuedCommand['value']
  source_uuid?: QueuedCommand['uuid']
  imagePasteIds?: number[]
  commandMode?: QueuedCommand['mode']
  origin?: QueuedCommand['origin']
  isMeta?: QueuedCommand['isMeta']
}

export type QueuedCommandAttachmentDependencies = Readonly<{
  buildImageContentBlocks(
    pastedContents: QueuedCommand['pastedContents'],
  ): Promise<QueuedCommandContentBlock[]>
  getImagePasteIds(
    pastedContents: QueuedCommand['pastedContents'],
  ): number[] | undefined
}>

const INLINE_NOTIFICATION_MODES = new Set<QueuedCommand['mode']>([
  'prompt',
  'task-notification',
])

/** Project inline queue entries into model attachments without queue I/O. */
export async function getQueuedCommandAttachments(
  queuedCommands: readonly QueuedCommand[] | null | undefined,
  dependencies: QueuedCommandAttachmentDependencies,
): Promise<QueuedCommandAttachment[]> {
  if (!queuedCommands) return []

  // Keep task notifications inline while a query is active. Otherwise they
  // remain queued, keep the pending-notification flag set, and wake SleepTool
  // repeatedly without making progress.
  const filtered = queuedCommands.filter(command =>
    INLINE_NOTIFICATION_MODES.has(command.mode),
  )

  return Promise.all(
    filtered.map(async command => {
      const imageBlocks = await dependencies.buildImageContentBlocks(
        command.pastedContents,
      )
      let prompt = command.value
      if (imageBlocks.length > 0) {
        const textValue =
          typeof command.value === 'string'
            ? command.value
            : extractTextContent(command.value, '\n')
        prompt = [
          { type: 'text' as const, text: textValue },
          ...imageBlocks,
        ]
      }

      return {
        type: 'queued_command' as const,
        prompt,
        source_uuid: command.uuid,
        imagePasteIds: dependencies.getImagePasteIds(command.pastedContents),
        commandMode: command.mode,
        origin: command.origin,
        isMeta: command.isMeta,
      }
    }),
  )
}
