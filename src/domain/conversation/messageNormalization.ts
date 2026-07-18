import type {
  AssistantMessage,
  Message,
  NormalizedAssistantMessage,
  NormalizedMessage,
  NormalizedUserMessage,
  UserMessage,
} from '../../types/message.js'

type UUID = `${string}-${string}-${string}-${string}-${string}`

/** Derive the stable child identity used when one message becomes many rows. */
export function deriveUUID(parentUUID: UUID, index: number): UUID {
  const hex = index.toString(16).padStart(12, '0')
  return `${parentUUID.slice(0, 24)}${hex}` as UUID
}

function projectUserContentBlock(
  message: UserMessage,
  content: Exclude<UserMessage['message']['content'], string>[number],
  uuid: UUID,
  imagePasteId: number | undefined,
): NormalizedUserMessage {
  // Keep the established normalized envelope shape, including undefined own
  // properties that the legacy user-message factory emitted.
  return {
    type: 'user',
    message: {
      role: 'user',
      content: [content],
    },
    isMeta: message.isMeta,
    isVisibleInTranscriptOnly: message.isVisibleInTranscriptOnly,
    isVirtual: message.isVirtual,
    isCompactSummary: undefined,
    summarizeMetadata: undefined,
    uuid,
    timestamp: message.timestamp,
    toolUseResult: message.toolUseResult,
    mcpMeta: message.mcpMeta,
    imagePasteIds: imagePasteId !== undefined ? [imagePasteId] : undefined,
    sourceToolAssistantUUID: undefined,
    permissionMode: undefined,
    origin: message.origin,
  }
}

export function normalizeMessages(
  messages: AssistantMessage[],
): NormalizedAssistantMessage[]
export function normalizeMessages(
  messages: UserMessage[],
): NormalizedUserMessage[]
export function normalizeMessages(
  messages: (AssistantMessage | UserMessage)[],
): (NormalizedAssistantMessage | NormalizedUserMessage)[]
export function normalizeMessages(messages: Message[]): NormalizedMessage[]
export function normalizeMessages(messages: Message[]): NormalizedMessage[] {
  let isNewChain = false

  return messages.flatMap(message => {
    switch (message.type) {
      case 'assistant': {
        isNewChain = isNewChain || message.message.content.length > 1
        return message.message.content.map((content, index) => {
          const uuid = isNewChain
            ? deriveUUID(message.uuid as UUID, index)
            : message.uuid
          return {
            type: 'assistant' as const,
            timestamp: message.timestamp,
            message: {
              ...message.message,
              content: [content],
              context_management: message.message.context_management ?? null,
            },
            isMeta: message.isMeta,
            isVirtual: message.isVirtual,
            requestId: message.requestId,
            uuid,
            error: message.error,
            isApiErrorMessage: message.isApiErrorMessage,
            advisorModel: message.advisorModel,
          } as NormalizedAssistantMessage
        })
      }
      case 'attachment':
      case 'progress':
      case 'system':
        return [message]
      case 'user': {
        if (typeof message.message.content === 'string') {
          const uuid = isNewChain
            ? deriveUUID(message.uuid as UUID, 0)
            : message.uuid
          return [
            {
              ...message,
              uuid,
              message: {
                ...message.message,
                content: [{ type: 'text', text: message.message.content }],
              },
            } as NormalizedMessage,
          ]
        }

        isNewChain = isNewChain || message.message.content.length > 1
        let imageIndex = 0
        return message.message.content.map((content, index) => {
          const isImage = content.type === 'image'
          const imagePasteId =
            isImage && message.imagePasteIds
              ? message.imagePasteIds[imageIndex]
              : undefined
          if (isImage) imageIndex++

          return projectUserContentBlock(
            message,
            content,
            isNewChain
              ? deriveUUID(message.uuid as UUID, index)
              : (message.uuid as UUID),
            imagePasteId,
          )
        })
      }
    }
  })
}
