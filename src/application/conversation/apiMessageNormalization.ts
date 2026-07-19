export type ApiMessageNormalizationInput = Readonly<{
  type: string
}>

export type ApiMessageNormalizationPipeline<
  InputMessage,
  ToolCollection,
  ApiMessage extends ApiMessageNormalizationInput,
> = Readonly<{
  projectMessages(
    messages: InputMessage[],
    tools: ToolCollection,
  ): ApiMessage[]
  isToolReferenceDeferralEnabled(): boolean
  relocateToolReferenceSiblings(messages: ApiMessage[]): ApiMessage[]
  filterOrphanedThinking(messages: ApiMessage[]): ApiMessage[]
  filterTrailingThinking(messages: ApiMessage[]): ApiMessage[]
  filterWhitespaceOnly(messages: ApiMessage[]): ApiMessage[]
  ensureNonEmptyAssistantContent(messages: ApiMessage[]): ApiMessage[]
  isSystemReminderSmooshingEnabled(): boolean
  mergeAdjacentUserMessages(messages: ApiMessage[]): ApiMessage[]
  smooshSystemReminderSiblings(messages: ApiMessage[]): ApiMessage[]
  sanitizeErrorToolResultContent(messages: ApiMessage[]): ApiMessage[]
  shouldAppendMessageIds(): boolean
  appendMessageId(message: ApiMessage): ApiMessage
  validateImages(messages: ApiMessage[]): void
}>

/** Run API message normalization stages in their required compatibility order. */
export function runApiMessageNormalization<
  InputMessage,
  ToolCollection,
  ApiMessage extends ApiMessageNormalizationInput,
>(
  messages: InputMessage[],
  tools: ToolCollection,
  pipeline: ApiMessageNormalizationPipeline<
    InputMessage,
    ToolCollection,
    ApiMessage
  >,
): ApiMessage[] {
  const projected = pipeline.projectMessages(messages, tools)

  // Relocate only after projection has merged the tool-reference siblings.
  const relocated = pipeline.isToolReferenceDeferralEnabled()
    ? pipeline.relocateToolReferenceSiblings(projected)
    : projected
  const withoutOrphanedThinking =
    pipeline.filterOrphanedThinking(relocated)

  // Trailing thinking removal can expose whitespace-only assistant content.
  const withoutTrailingThinking = pipeline.filterTrailingThinking(
    withoutOrphanedThinking,
  )
  const withoutWhitespace = pipeline.filterWhitespaceOnly(
    withoutTrailingThinking,
  )
  const withNonEmptyAssistantContent =
    pipeline.ensureNonEmptyAssistantContent(withoutWhitespace)

  // Adjacent-user merging exists only to feed reminder smooshing.
  const smooshed = pipeline.isSystemReminderSmooshingEnabled()
    ? pipeline.smooshSystemReminderSiblings(
        pipeline.mergeAdjacentUserMessages(withNonEmptyAssistantContent),
      )
    : withNonEmptyAssistantContent

  // Persisted pre-smoosh transcripts still require unconditional sanitizing.
  const sanitized = pipeline.sanitizeErrorToolResultContent(smooshed)

  // IDs must describe the messages that survive every merge and filter.
  if (pipeline.shouldAppendMessageIds()) {
    for (let index = 0; index < sanitized.length; index++) {
      const message = sanitized[index]!
      if (message.type === 'user') {
        sanitized[index] = pipeline.appendMessageId(message)
      }
    }
  }

  pipeline.validateImages(sanitized)
  return sanitized
}
