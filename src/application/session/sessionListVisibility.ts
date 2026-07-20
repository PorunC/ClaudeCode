import { getSessionIdFromLog } from '../../domain/session/sessionLogIdentity.js'
import type { LogOption } from '../../types/logs.js'

export type SessionListVisibilityDependencies = {
  getCurrentSessionId(): string
  getFirstMeaningfulUserText(
    messages: LogOption['messages'],
  ): string | undefined
}

export type SessionListEntryVisibility = (log: LogOption) => boolean

/** Apply the established resume-list visibility policy without UI dependencies. */
export function isSessionListEntryVisible(
  dependencies: SessionListVisibilityDependencies,
  log: LogOption,
): boolean {
  const currentSessionId = dependencies.getCurrentSessionId()
  const logSessionId = getSessionIdFromLog(log)
  if (currentSessionId && logSessionId === currentSessionId) return true
  if (log.customTitle) return true
  if (dependencies.getFirstMeaningfulUserText(log.messages)) return true
  return Boolean(log.firstPrompt || log.customTitle)
}
