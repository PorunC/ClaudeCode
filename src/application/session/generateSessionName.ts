export type GenerateSessionNameDependencies<Message> = {
  extractConversationText(messages: readonly Message[]): string
  requestName(conversationText: string, signal: AbortSignal): Promise<string>
  parseName(responseText: string): string | null
  reportFailure(error: unknown): void
}

/** Coordinate session-name generation while keeping query and logging behind ports. */
export async function generateSessionName<Message>(
  dependencies: GenerateSessionNameDependencies<Message>,
  messages: readonly Message[],
  signal: AbortSignal,
): Promise<string | null> {
  const conversationText = dependencies.extractConversationText(messages)
  if (!conversationText) return null

  try {
    const responseText = await dependencies.requestName(conversationText, signal)
    return dependencies.parseName(responseText)
  } catch (error) {
    dependencies.reportFailure(error)
    return null
  }
}
