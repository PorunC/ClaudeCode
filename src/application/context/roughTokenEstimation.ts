import {
  roughTokenCountEstimationForContent,
  type TokenBlockSerializer,
} from '../../domain/conversation/roughTokenEstimation.js'

export type RoughTokenMessage<Attachment = unknown> = {
  type: string
  message?: { content?: unknown }
  attachment?: Attachment
}

type ProjectedAttachmentMessage = {
  message: { content?: unknown }
}

export type RoughTokenEstimationDependencies<Attachment> = {
  stringify: TokenBlockSerializer
  normalizeAttachment(
    attachment: Attachment,
  ): readonly ProjectedAttachmentMessage[]
}

export function roughTokenCountEstimationForMessage<Attachment>(
  message: RoughTokenMessage<Attachment>,
  dependencies: RoughTokenEstimationDependencies<Attachment>,
): number {
  if (
    (message.type === 'assistant' || message.type === 'user') &&
    message.message?.content
  ) {
    return roughTokenCountEstimationForContent(
      message.message.content,
      dependencies.stringify,
    )
  }

  if (message.type === 'attachment' && message.attachment) {
    let totalTokens = 0
    for (const projected of dependencies.normalizeAttachment(
      message.attachment,
    )) {
      totalTokens += roughTokenCountEstimationForContent(
        projected.message.content,
        dependencies.stringify,
      )
    }
    return totalTokens
  }

  return 0
}

export function roughTokenCountEstimationForMessages<Attachment>(
  messages: readonly RoughTokenMessage<Attachment>[],
  dependencies: RoughTokenEstimationDependencies<Attachment>,
): number {
  let totalTokens = 0
  for (const message of messages) {
    totalTokens += roughTokenCountEstimationForMessage(message, dependencies)
  }
  return totalTokens
}
