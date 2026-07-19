import { describe, expect, test } from 'bun:test'
import type { ImageBlockParam } from '@anthropic-ai/sdk/resources/messages.mjs'
import type { PastedContent } from '../../utils/config.js'
import {
  buildImageContentBlocks,
  type ImageContentBlockDependencies,
} from './imageContentBlocks.js'

const image: PastedContent = {
  id: 4,
  type: 'image',
  content: 'raw-base64',
  mediaType: 'image/jpeg',
}

function dependencies(
  overrides: Partial<ImageContentBlockDependencies> = {},
): ImageContentBlockDependencies {
  return {
    isValidImagePaste: content => content.type === 'image',
    resizeImageBlock: async block => ({ block }),
    ...overrides,
  }
}

describe('image content block infrastructure', () => {
  test('returns no blocks for absent or non-image pasted content', async () => {
    expect(await buildImageContentBlocks(undefined, dependencies())).toEqual([])
    expect(
      await buildImageContentBlocks(
        { 1: { id: 1, type: 'text', content: 'text' } },
        dependencies(),
      ),
    ).toEqual([])
  })

  test('builds API image blocks and applies the resize adapter', async () => {
    const calls: ImageBlockParam[] = []
    const result = await buildImageContentBlocks(
      { [image.id]: image },
      dependencies({
        resizeImageBlock: async block => {
          calls.push(block)
          return {
            block: {
              ...block,
              source: {
                ...block.source,
                media_type: 'image/png',
              },
            } as ImageBlockParam,
          }
        },
      }),
    )

    expect(calls).toEqual([
      {
        type: 'image',
        source: {
          type: 'base64',
          media_type: 'image/jpeg',
          data: 'raw-base64',
        },
      },
    ])
    expect(result[0]?.source).toMatchObject({
      type: 'base64',
      media_type: 'image/png',
      data: 'raw-base64',
    })
  })
})
