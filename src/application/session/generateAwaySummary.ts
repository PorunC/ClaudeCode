const RECENT_MESSAGE_WINDOW = 30

export type AwaySummaryResponse = {
  isApiErrorMessage: boolean
  text: string
}

export type GenerateAwaySummaryDependencies<Message> = {
  getSessionMemoryContent(): Promise<string | null>
  requestSummary(
    messages: readonly Message[],
    memory: string | null,
    signal: AbortSignal,
  ): Promise<AwaySummaryResponse>
  isUserAbortError(error: unknown): boolean
  reportApiError(text: string): void
  reportFailure(error: unknown): void
}

/** Coordinate recap generation while keeping storage, API, and logging behind ports. */
export async function generateAwaySummary<Message>(
  dependencies: GenerateAwaySummaryDependencies<Message>,
  messages: readonly Message[],
  signal: AbortSignal,
): Promise<string | null> {
  if (messages.length === 0) return null

  try {
    const memory = await dependencies.getSessionMemoryContent()
    const recentMessages = messages.slice(-RECENT_MESSAGE_WINDOW)
    const response = await dependencies.requestSummary(
      recentMessages,
      memory,
      signal,
    )

    if (response.isApiErrorMessage) {
      dependencies.reportApiError(response.text)
      return null
    }
    return response.text
  } catch (error) {
    if (dependencies.isUserAbortError(error) || signal.aborted) return null
    dependencies.reportFailure(error)
    return null
  }
}
