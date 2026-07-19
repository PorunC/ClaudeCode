import type {
  Base64ImageSource,
  ImageBlockParam,
} from '@anthropic-ai/sdk/resources/messages.mjs'
import { isValidImagePaste } from '../../types/textInputTypes.js'
import type { PastedContent } from '../../utils/config.js'
import { maybeResizeAndDownsampleImageBlock } from '../../utils/imageResizer.js'

export type ImageContentBlockDependencies = Readonly<{
  isValidImagePaste(content: PastedContent): boolean
  resizeImageBlock(
    block: ImageBlockParam,
  ): Promise<{ block: ImageBlockParam }>
}>

const defaultDependencies: ImageContentBlockDependencies = {
  isValidImagePaste,
  resizeImageBlock: maybeResizeAndDownsampleImageBlock,
}

/** Convert pasted image records into API image blocks, resizing as needed. */
export async function buildImageContentBlocks(
  pastedContents: Record<number, PastedContent> | undefined,
  dependencies: ImageContentBlockDependencies = defaultDependencies,
): Promise<ImageBlockParam[]> {
  if (!pastedContents) return []

  const imageContents = Object.values(pastedContents).filter(
    dependencies.isValidImagePaste,
  )
  if (imageContents.length === 0) return []

  const results = await Promise.all(
    imageContents.map(async image => {
      const block: ImageBlockParam = {
        type: 'image',
        source: {
          type: 'base64',
          media_type: (image.mediaType ||
            'image/png') as Base64ImageSource['media_type'],
          data: image.content,
        },
      }
      const resized = await dependencies.resizeImageBlock(block)
      return resized.block
    }),
  )

  return results
}
