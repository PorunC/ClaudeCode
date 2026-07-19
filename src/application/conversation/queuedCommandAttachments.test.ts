import { describe, expect, test } from 'bun:test'
import type { QueuedCommand } from '../../types/textInputTypes.js'
import {
  getQueuedCommandAttachments,
  type QueuedCommandAttachmentDependencies,
} from './queuedCommandAttachments.js'

const dependencies = (
  overrides: Partial<QueuedCommandAttachmentDependencies> = {},
): QueuedCommandAttachmentDependencies => ({
  buildImageContentBlocks: async () => [],
  getImagePasteIds: () => undefined,
  ...overrides,
})

describe('queued command attachment application flow', () => {
  test('returns no attachments for an absent queue and filters non-inline modes', async () => {
    expect(await getQueuedCommandAttachments(undefined, dependencies())).toEqual(
      [],
    )
    expect(await getQueuedCommandAttachments(null, dependencies())).toEqual([])
    expect(
      await getQueuedCommandAttachments(
        [
          { value: 'run', mode: 'bash' },
          { value: 'show', mode: 'prompt' },
        ],
        dependencies(),
      ),
    ).toEqual([
      {
        type: 'queued_command',
        prompt: 'show',
        source_uuid: undefined,
        imagePasteIds: undefined,
        commandMode: 'prompt',
        origin: undefined,
        isMeta: undefined,
      },
    ])
  })

  test('adds text and image blocks while preserving queue metadata', async () => {
    const command: QueuedCommand = {
      value: [{ type: 'text', text: 'look at this' }],
      mode: 'prompt',
      uuid: 'command-1' as QueuedCommand['uuid'],
      origin: { kind: 'channel', server: 'chat' },
      isMeta: true,
      pastedContents: {
        4: { id: 4, type: 'image', content: 'raw', mediaType: 'image/png' },
      },
    }
    const image = {
      type: 'image' as const,
      source: {
        type: 'base64' as const,
        media_type: 'image/png' as const,
        data: 'raw',
      },
    }

    const result = await getQueuedCommandAttachments(
      [command],
      dependencies({
        buildImageContentBlocks: async () => [image],
        getImagePasteIds: contents =>
          contents ? Object.values(contents).map(content => content.id) : [],
      }),
    )

    expect(result).toEqual([
      {
        type: 'queued_command',
        prompt: [
          {
            type: 'text',
            text: 'look at this',
          },
          image,
        ],
        source_uuid: 'command-1',
        imagePasteIds: [4],
        commandMode: 'prompt',
        origin: { kind: 'channel', server: 'chat' },
        isMeta: true,
      },
    ])
  })
})
