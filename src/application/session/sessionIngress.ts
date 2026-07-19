import {
  collectTeleportPayloads,
  findLastEntryUuid,
  getFinalEntryUuid,
  getSessionConflictMessage,
  getSessionIngressRetryDelay,
  isSessionAppendSuccess,
  isTeleportCursorComplete,
  parseSessionLoglines,
  SESSION_INGRESS_MAX_RETRIES,
  SESSION_INGRESS_MAX_TELEPORT_PAGES,
  type TeleportEventPage,
} from '../../domain/session/sessionIngress.js'

export type SessionIngressHeaders = Record<string, string>

export type SessionIngressHttpResponse = {
  status: number
  statusText: string
  data: unknown
  headers: Record<string, unknown>
}

export type SessionIngressRequestPort = {
  appendLog(input: {
    url: string
    entry: unknown
    headers: SessionIngressHeaders
  }): Promise<SessionIngressHttpResponse>
  fetchLogs(input: {
    url: string
    headers: SessionIngressHeaders
    afterLastCompact: boolean
  }): Promise<SessionIngressHttpResponse>
  fetchTeleportPage(input: {
    url: string
    headers: SessionIngressHeaders
    limit: number
    cursor?: string
  }): Promise<SessionIngressHttpResponse>
}

export type SessionIngressRuntimePort = {
  inspectError(error: unknown): {
    message?: unknown
    status?: unknown
  }
  serialize(value: unknown): string
  sleep(delayMs: number): Promise<void>
}

type DiagnosticLevel = 'info' | 'warn' | 'error'

export type SessionIngressTelemetryPort = {
  debug(message: string): void
  error(error: Error): void
  diagnostic(
    level: DiagnosticLevel,
    event: string,
    metadata?: Record<string, unknown>,
  ): void
}

export type SessionIngressChainState = {
  getLastUuid(sessionId: string): string | undefined
  setLastUuid(sessionId: string, uuid: string): void
}

export type SessionIngressDependencies = {
  requests: SessionIngressRequestPort
  runtime: SessionIngressRuntimePort
  telemetry: SessionIngressTelemetryPort
  chain: SessionIngressChainState
  policy: {
    shouldFetchAfterLastCompact(): boolean
  }
}

export type SessionAppendEntry = {
  uuid: string
}

export async function appendSessionLogWithRetry(
  dependencies: SessionIngressDependencies,
  input: {
    sessionId: string
    entry: SessionAppendEntry
    url: string
    headers: SessionIngressHeaders
  },
): Promise<boolean> {
  for (
    let attempt = 1;
    attempt <= SESSION_INGRESS_MAX_RETRIES;
    attempt++
  ) {
    try {
      const lastUuid = dependencies.chain.getLastUuid(input.sessionId)
      const requestHeaders = { ...input.headers }
      if (lastUuid) {
        requestHeaders['Last-Uuid'] = lastUuid
      }

      const response = await dependencies.requests.appendLog({
        url: input.url,
        entry: input.entry,
        headers: requestHeaders,
      })

      if (isSessionAppendSuccess(response.status)) {
        dependencies.chain.setLastUuid(
          input.sessionId,
          input.entry.uuid,
        )
        dependencies.telemetry.debug(
          `Successfully persisted session log entry for session ${input.sessionId}`,
        )
        return true
      }

      if (response.status === 409) {
        const serverLastUuid = response.headers['x-last-uuid']
        if (serverLastUuid === input.entry.uuid) {
          dependencies.chain.setLastUuid(
            input.sessionId,
            input.entry.uuid,
          )
          dependencies.telemetry.debug(
            `Session entry ${input.entry.uuid} already present on server, recovering from stale state`,
          )
          dependencies.telemetry.diagnostic(
            'info',
            'session_persist_recovered_from_409',
          )
          return true
        }

        if (serverLastUuid) {
          dependencies.chain.setLastUuid(
            input.sessionId,
            serverLastUuid as string,
          )
          dependencies.telemetry.debug(
            `Session 409: adopting server lastUuid=${serverLastUuid} from header, retrying entry ${input.entry.uuid}`,
          )
        } else {
          const logs = await fetchSessionLogsFromUrl(dependencies, {
            sessionId: input.sessionId,
            url: input.url,
            headers: input.headers,
          })
          const adoptedUuid = findLastEntryUuid(logs)
          if (adoptedUuid) {
            dependencies.chain.setLastUuid(
              input.sessionId,
              adoptedUuid,
            )
            dependencies.telemetry.debug(
              `Session 409: re-fetched ${logs!.length} entries, adopting lastUuid=${adoptedUuid}, retrying entry ${input.entry.uuid}`,
            )
          } else {
            const errorMessage = getSessionConflictMessage(response.data)
            dependencies.telemetry.error(
              new Error(
                `Session persistence conflict: UUID mismatch for session ${input.sessionId}, entry ${input.entry.uuid}. ${errorMessage}`,
              ),
            )
            dependencies.telemetry.diagnostic(
              'error',
              'session_persist_fail_concurrent_modification',
            )
            return false
          }
        }
        dependencies.telemetry.diagnostic(
          'info',
          'session_persist_409_adopt_server_uuid',
        )
        continue
      }

      if (response.status === 401) {
        dependencies.telemetry.debug('Session token expired or invalid')
        dependencies.telemetry.diagnostic(
          'error',
          'session_persist_fail_bad_token',
        )
        return false
      }

      dependencies.telemetry.debug(
        `Failed to persist session log: ${response.status} ${response.statusText}`,
      )
      dependencies.telemetry.diagnostic(
        'error',
        'session_persist_fail_status',
        { status: response.status, attempt },
      )
    } catch (error) {
      const inspected = dependencies.runtime.inspectError(error)
      dependencies.telemetry.error(
        new Error(`Error persisting session log: ${inspected.message}`),
      )
      dependencies.telemetry.diagnostic(
        'error',
        'session_persist_fail_status',
        { status: inspected.status, attempt },
      )
    }

    if (attempt === SESSION_INGRESS_MAX_RETRIES) {
      dependencies.telemetry.debug(
        `Remote persistence failed after ${SESSION_INGRESS_MAX_RETRIES} attempts`,
      )
      dependencies.telemetry.diagnostic(
        'error',
        'session_persist_error_retries_exhausted',
        { attempt },
      )
      return false
    }

    const delayMs = getSessionIngressRetryDelay(attempt)
    dependencies.telemetry.debug(
      `Remote persistence attempt ${attempt}/${SESSION_INGRESS_MAX_RETRIES} failed, retrying in ${delayMs}ms…`,
    )
    await dependencies.runtime.sleep(delayMs)
  }

  return false
}

export async function fetchSessionLogsFromUrl(
  dependencies: SessionIngressDependencies,
  input: {
    sessionId: string
    url: string
    headers: SessionIngressHeaders
  },
): Promise<unknown[] | null> {
  try {
    const response = await dependencies.requests.fetchLogs({
      url: input.url,
      headers: input.headers,
      afterLastCompact:
        dependencies.policy.shouldFetchAfterLastCompact(),
    })

    if (response.status === 200) {
      const logs = parseSessionLoglines(response.data)
      if (!logs) {
        dependencies.telemetry.error(
          new Error(
            `Invalid session logs response format: ${dependencies.runtime.serialize(response.data)}`,
          ),
        )
        dependencies.telemetry.diagnostic(
          'error',
          'session_get_fail_invalid_response',
        )
        return null
      }

      dependencies.telemetry.debug(
        `Fetched ${logs.length} session logs for session ${input.sessionId}`,
      )
      return logs
    }

    if (response.status === 404) {
      dependencies.telemetry.debug(
        `No existing logs for session ${input.sessionId}`,
      )
      dependencies.telemetry.diagnostic(
        'warn',
        'session_get_no_logs_for_session',
      )
      return []
    }

    if (response.status === 401) {
      dependencies.telemetry.debug('Auth token expired or invalid')
      dependencies.telemetry.diagnostic(
        'error',
        'session_get_fail_bad_token',
      )
      throw new Error(
        'Your session has expired. Please run /login to sign in again.',
      )
    }

    dependencies.telemetry.debug(
      `Failed to fetch session logs: ${response.status} ${response.statusText}`,
    )
    dependencies.telemetry.diagnostic(
      'error',
      'session_get_fail_status',
      { status: response.status },
    )
    return null
  } catch (error) {
    const inspected = dependencies.runtime.inspectError(error)
    dependencies.telemetry.error(
      new Error(`Error fetching session logs: ${inspected.message}`),
    )
    dependencies.telemetry.diagnostic(
      'error',
      'session_get_fail_status',
      { status: inspected.status },
    )
    return null
  }
}

export async function getSessionLogsForHydration(
  dependencies: SessionIngressDependencies,
  input: {
    sessionId: string
    url: string
    headers: SessionIngressHeaders
  },
): Promise<unknown[] | null> {
  const logs = await fetchSessionLogsFromUrl(dependencies, input)
  if (logs && logs.length > 0) {
    const lastUuid = getFinalEntryUuid(logs)
    if (lastUuid) {
      dependencies.chain.setLastUuid(input.sessionId, lastUuid)
    }
  }
  return logs
}

export async function fetchTeleportEvents(
  dependencies: SessionIngressDependencies,
  input: {
    sessionId: string
    url: string
    headers: SessionIngressHeaders
  },
): Promise<unknown[] | null> {
  dependencies.telemetry.debug(
    `[teleport] Fetching events from: ${input.url}`,
  )

  const all: unknown[] = []
  let cursor: string | undefined
  let pages = 0

  while (pages < SESSION_INGRESS_MAX_TELEPORT_PAGES) {
    let response: SessionIngressHttpResponse
    try {
      response = await dependencies.requests.fetchTeleportPage({
        url: input.url,
        headers: input.headers,
        limit: 1000,
        ...(cursor !== undefined ? { cursor } : {}),
      })
    } catch (error) {
      const inspected = dependencies.runtime.inspectError(error)
      dependencies.telemetry.error(
        new Error(`Teleport events fetch failed: ${inspected.message}`),
      )
      dependencies.telemetry.diagnostic(
        'error',
        'teleport_events_fetch_fail',
      )
      return null
    }

    if (response.status === 404) {
      dependencies.telemetry.debug(
        `[teleport] Session ${input.sessionId} not found (page ${pages})`,
      )
      dependencies.telemetry.diagnostic(
        'warn',
        'teleport_events_not_found',
      )
      return pages === 0 ? null : all
    }

    if (response.status === 401) {
      dependencies.telemetry.diagnostic(
        'error',
        'teleport_events_bad_token',
      )
      throw new Error(
        'Your session has expired. Please run /login to sign in again.',
      )
    }

    if (response.status !== 200) {
      dependencies.telemetry.error(
        new Error(
          `Teleport events returned ${response.status}: ${dependencies.runtime.serialize(response.data)}`,
        ),
      )
      dependencies.telemetry.diagnostic(
        'error',
        'teleport_events_bad_status',
      )
      return null
    }

    const { data, next_cursor } = response.data as TeleportEventPage
    if (!Array.isArray(data)) {
      dependencies.telemetry.error(
        new Error(
          `Teleport events invalid response shape: ${dependencies.runtime.serialize(response.data)}`,
        ),
      )
      dependencies.telemetry.diagnostic(
        'error',
        'teleport_events_invalid_shape',
      )
      return null
    }

    all.push(...collectTeleportPayloads(data))
    pages++
    if (isTeleportCursorComplete(next_cursor)) {
      break
    }
    cursor = next_cursor
  }

  if (pages >= SESSION_INGRESS_MAX_TELEPORT_PAGES) {
    dependencies.telemetry.error(
      new Error(
        `Teleport events hit page cap (${SESSION_INGRESS_MAX_TELEPORT_PAGES}) for ${input.sessionId}`,
      ),
    )
    dependencies.telemetry.diagnostic(
      'warn',
      'teleport_events_page_cap',
    )
  }

  dependencies.telemetry.debug(
    `[teleport] Fetched ${all.length} events over ${pages} page(s) for ${input.sessionId}`,
  )
  return all
}
