export type AwaySummaryHistoryEntry = {
  type: string
  isMeta?: boolean
  isCompactSummary?: boolean
  subtype?: string
}

/** Prevent duplicate recaps until a new user-authored turn begins. */
export function hasSummarySinceLastUserTurn(
  messages: readonly AwaySummaryHistoryEntry[],
): boolean {
  for (let index = messages.length - 1; index >= 0; index--) {
    const message = messages[index]!
    if (
      message.type === 'user' &&
      !message.isMeta &&
      !message.isCompactSummary
    ) {
      return false
    }
    if (message.type === 'system' && message.subtype === 'away_summary') {
      return true
    }
  }
  return false
}
