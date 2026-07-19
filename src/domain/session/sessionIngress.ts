export const SESSION_INGRESS_MAX_RETRIES = 10
export const SESSION_INGRESS_MAX_TELEPORT_PAGES = 100

const SESSION_INGRESS_BASE_DELAY_MS = 500
const SESSION_INGRESS_MAX_DELAY_MS = 8000

export function getSessionIngressRetryDelay(attempt: number): number {
  return Math.min(
    SESSION_INGRESS_BASE_DELAY_MS * Math.pow(2, attempt - 1),
    SESSION_INGRESS_MAX_DELAY_MS,
  )
}

export function isSessionAppendSuccess(status: number): boolean {
  return status === 200 || status === 201
}

export function getEntryUuid(entry: unknown): string | undefined {
  if (!entry || typeof entry !== 'object' || !('uuid' in entry)) {
    return undefined
  }
  const uuid = (entry as { uuid?: unknown }).uuid
  return uuid ? (uuid as string) : undefined
}

/** Use only the final entry when hydrating the local append-chain head. */
export function getFinalEntryUuid(
  entries: readonly unknown[],
): string | undefined {
  return entries.length > 0
    ? getEntryUuid(entries.at(-1))
    : undefined
}

/** Conflicts may end in metadata entries, so scan backward for a UUID. */
export function findLastEntryUuid(
  entries: readonly unknown[] | null,
): string | undefined {
  if (!entries) return undefined
  for (let index = entries.length - 1; index >= 0; index--) {
    const uuid = getEntryUuid(entries[index])
    if (uuid) return uuid
  }
  return undefined
}

export function parseSessionLoglines(
  data: unknown,
): unknown[] | null {
  if (!data || typeof data !== 'object') return null
  const loglines = (data as { loglines?: unknown }).loglines
  return Array.isArray(loglines) ? loglines : null
}

export function getSessionConflictMessage(data: unknown): unknown {
  if (!data || typeof data !== 'object') {
    return 'Concurrent modification detected'
  }
  const error = (data as { error?: unknown }).error
  if (!error || typeof error !== 'object') {
    return 'Concurrent modification detected'
  }
  return (
    (error as { message?: unknown }).message ||
    'Concurrent modification detected'
  )
}

export type TeleportEventPage = {
  data: Array<{ payload: unknown | null }>
  next_cursor?: string | null
}

export function collectTeleportPayloads(
  events: ReadonlyArray<{ payload: unknown | null }>,
): unknown[] {
  return events.flatMap(event =>
    event.payload === null ? [] : [event.payload],
  )
}

export function isTeleportCursorComplete(
  nextCursor: string | null | undefined,
): boolean {
  return nextCursor == null
}
