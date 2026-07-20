import type { UUID } from 'crypto'
import type { LogOption } from '../../types/logs.js'

/** Resolve the session ID from either a lite descriptor or its first message. */
export function getSessionIdFromLog(log: LogOption): UUID | undefined {
  if (log.sessionId) return log.sessionId as UUID
  return log.messages[0]?.sessionId as UUID | undefined
}

/** Identify descriptors whose messages still need to be loaded from disk. */
export function isLiteLog(log: LogOption): boolean {
  return log.messages.length === 0 && log.sessionId !== undefined
}
