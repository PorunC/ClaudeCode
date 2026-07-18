import type {
  Base64ImageSource,
  ImageBlockParam,
} from '@anthropic-ai/sdk/resources/messages.mjs'
import type { PlanFeedbackImage } from '../../application/plans/rejectPlan.js'
import { maybeResizeAndDownsampleImageBlock } from '../../utils/imageResizer.js'

export type PlanFeedbackImageDependencies = {
  resizeImage: typeof maybeResizeAndDownsampleImageBlock
}

const defaultDependencies: PlanFeedbackImageDependencies = {
  resizeImage: maybeResizeAndDownsampleImageBlock,
}

/** Convert pasted plan feedback to the resized SDK image block. */
export async function preparePlanFeedbackImage(
  image: PlanFeedbackImage,
  dependencies: PlanFeedbackImageDependencies = defaultDependencies,
): Promise<ImageBlockParam> {
  const block: ImageBlockParam = {
    type: 'image',
    source: {
      type: 'base64',
      media_type: (image.mediaType || 'image/png') as Base64ImageSource['media_type'],
      data: image.content,
    },
  }
  return (await dependencies.resizeImage(block)).block
}
