import type { Message } from '../../types/message.js'

export type ImagePasteContentBlock = {
  type: string
}

function getNextImagePasteId(messages: readonly Message[]): number {
  let maxId = 0
  for (const message of messages) {
    if (message.type === 'user' && message.imagePasteIds) {
      for (const id of message.imagePasteIds) {
        if (id > maxId) maxId = id
      }
    }
  }
  return maxId + 1
}

/** Allocate sequential labels for image blocks appended to a user message. */
export function allocateImagePasteIds(
  messages: readonly Message[],
  contentBlocks: readonly ImagePasteContentBlock[] | undefined,
): number[] | undefined {
  const imageCount =
    contentBlocks?.filter(block => block.type === 'image').length ?? 0
  if (imageCount === 0) return undefined

  const startId = getNextImagePasteId(messages)
  return Array.from({ length: imageCount }, (_, index) => startId + index)
}
