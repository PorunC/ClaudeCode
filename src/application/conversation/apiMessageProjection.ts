export type ApiMessageProjectionInput = Readonly<{
  type: string
}>

type MessageOfType<Message, Type extends string> = Extract<
  Message,
  { type: Type }
>

export type PreparedApiMessageProjection<PreparedMessage, Context> = Readonly<{
  messages: PreparedMessage[]
  context: Context
}>

export type ApiMessageProjectionHandlers<
  InputMessage,
  ToolCollection,
  PreparedMessage extends ApiMessageProjectionInput,
  Context,
  ApiMessage extends ApiMessageProjectionInput,
> = Readonly<{
  prepareMessages(
    messages: InputMessage[],
    tools: ToolCollection,
  ): PreparedApiMessageProjection<PreparedMessage, Context>
  projectSystemMessage(
    message: MessageOfType<PreparedMessage, 'system'>,
    context: Context,
  ): MessageOfType<ApiMessage, 'user'>
  projectUserMessage(
    message: MessageOfType<PreparedMessage, 'user'>,
    context: Context,
  ): MessageOfType<ApiMessage, 'user'> | null
  projectAssistantMessage(
    message: MessageOfType<PreparedMessage, 'assistant'>,
    context: Context,
    tools: ToolCollection,
  ): MessageOfType<ApiMessage, 'assistant'>
  projectAttachmentMessage(
    message: MessageOfType<PreparedMessage, 'attachment'>,
    context: Context,
  ): MessageOfType<ApiMessage, 'user'>[]
  mergeUserMessages(
    first: MessageOfType<ApiMessage, 'user'>,
    second: MessageOfType<ApiMessage, 'user'>,
  ): MessageOfType<ApiMessage, 'user'>
  mergeUserMessagesAndToolResults(
    first: MessageOfType<ApiMessage, 'user'>,
    second: MessageOfType<ApiMessage, 'user'>,
  ): MessageOfType<ApiMessage, 'user'>
  isToolResultMessage(message: ApiMessage): boolean
  getAssistantMessageId(
    message: MessageOfType<ApiMessage, 'assistant'>,
  ): string | undefined
  mergeAssistantMessages(
    first: MessageOfType<ApiMessage, 'assistant'>,
    second: MessageOfType<ApiMessage, 'assistant'>,
  ): MessageOfType<ApiMessage, 'assistant'>
}>

/** Project prepared conversation messages into alternating API message turns. */
export function runApiMessageProjection<
  InputMessage,
  ToolCollection,
  PreparedMessage extends ApiMessageProjectionInput,
  Context,
  ApiMessage extends ApiMessageProjectionInput,
>(
  messages: InputMessage[],
  tools: ToolCollection,
  handlers: ApiMessageProjectionHandlers<
    InputMessage,
    ToolCollection,
    PreparedMessage,
    Context,
    ApiMessage
  >,
): ApiMessage[] {
  const prepared = handlers.prepareMessages(messages, tools)
  const result: ApiMessage[] = []

  for (const message of prepared.messages) {
    switch (message.type) {
      case 'system': {
        const projected = handlers.projectSystemMessage(
          message as MessageOfType<PreparedMessage, 'system'>,
          prepared.context,
        )
        const previous = result.at(-1)
        if (previous?.type === 'user') {
          result[result.length - 1] = handlers.mergeUserMessages(
            previous as MessageOfType<ApiMessage, 'user'>,
            projected,
          )
        } else {
          result.push(projected)
        }
        break
      }
      case 'user': {
        const projected = handlers.projectUserMessage(
          message as MessageOfType<PreparedMessage, 'user'>,
          prepared.context,
        )
        if (projected === null) break

        const previous = result.at(-1)
        if (previous?.type === 'user') {
          result[result.length - 1] = handlers.mergeUserMessages(
            previous as MessageOfType<ApiMessage, 'user'>,
            projected,
          )
        } else {
          result.push(projected)
        }
        break
      }
      case 'assistant': {
        const projected = handlers.projectAssistantMessage(
          message as MessageOfType<PreparedMessage, 'assistant'>,
          prepared.context,
          tools,
        )
        const projectedId = handlers.getAssistantMessageId(projected)
        let merged = false

        // Streaming fragments can be interleaved with tool results and other
        // assistants, so scan back to the nearest ordinary user boundary.
        for (let index = result.length - 1; index >= 0; index--) {
          const candidate = result[index]!
          if (
            candidate.type !== 'assistant' &&
            !handlers.isToolResultMessage(candidate)
          ) {
            break
          }
          if (candidate.type !== 'assistant') continue

          const assistant = candidate as MessageOfType<
            ApiMessage,
            'assistant'
          >
          if (handlers.getAssistantMessageId(assistant) === projectedId) {
            result[index] = handlers.mergeAssistantMessages(
              assistant,
              projected,
            )
            merged = true
            break
          }
        }

        if (!merged) result.push(projected)
        break
      }
      case 'attachment': {
        const projected = handlers.projectAttachmentMessage(
          message as MessageOfType<PreparedMessage, 'attachment'>,
          prepared.context,
        )
        const previous = result.at(-1)
        if (previous?.type === 'user') {
          result[result.length - 1] = projected.reduce(
            handlers.mergeUserMessagesAndToolResults,
            previous as MessageOfType<ApiMessage, 'user'>,
          )
        } else {
          result.push(...projected)
        }
        break
      }
    }
  }

  return result
}
