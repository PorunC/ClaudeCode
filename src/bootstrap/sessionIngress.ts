import type { Entry, TranscriptMessage } from '../types/logs.js'
import {
  appendSessionLogWithRetry,
  fetchSessionLogsFromUrl,
  fetchTeleportEvents as fetchTeleportEventsUseCase,
  getSessionLogsForHydration,
  type SessionIngressDependencies,
} from '../application/session/sessionIngress.js'
import {
  createSessionIngressOAuthRequest,
  createTeleportEventsRequest,
  inspectSessionIngressError,
  sessionIngressRequestClient,
} from '../infrastructure/api/sessionIngressClient.js'
import { logForDebugging } from '../utils/debug.js'
import { logForDiagnosticsNoPII } from '../utils/diagLogs.js'
import { isEnvTruthy } from '../utils/envUtils.js'
import { logError } from '../utils/log.js'
import { sequential } from '../utils/sequential.js'
import { getSessionIngressAuthToken } from '../utils/sessionIngressAuth.js'
import { sleep } from '../utils/sleep.js'
import { jsonStringify } from '../utils/slowOperations.js'

type SequentialAppend = (
  entry: TranscriptMessage,
  url: string,
  headers: Record<string, string>,
) => Promise<boolean>

type SessionIngressApplicationAdapters = Omit<
  SessionIngressDependencies,
  'chain'
>

export type SessionIngressServiceDependencies = {
  application: SessionIngressApplicationAdapters
  getAuthToken(): string | null
  makeSequentialAppend(operation: SequentialAppend): SequentialAppend
  createOAuthRequest(
    sessionId: string,
    accessToken: string,
    orgUuid: string,
  ): { url: string; headers: Record<string, string> }
  createTeleportRequest(
    sessionId: string,
    accessToken: string,
    orgUuid: string,
  ): { url: string; headers: Record<string, string> }
}

export type SessionIngressService = {
  appendSessionLog(
    sessionId: string,
    entry: TranscriptMessage,
    url: string,
  ): Promise<boolean>
  getSessionLogs(sessionId: string, url: string): Promise<Entry[] | null>
  getSessionLogsViaOAuth(
    sessionId: string,
    accessToken: string,
    orgUuid: string,
  ): Promise<Entry[] | null>
  getTeleportEvents(
    sessionId: string,
    accessToken: string,
    orgUuid: string,
  ): Promise<Entry[] | null>
  clearSession(sessionId: string): void
  clearAllSessions(): void
}

export function createSessionIngressService(
  dependencies: SessionIngressServiceDependencies,
): SessionIngressService {
  const lastUuidBySession = new Map<string, string>()
  const sequentialAppendBySession = new Map<string, SequentialAppend>()
  const applicationDependencies: SessionIngressDependencies = {
    ...dependencies.application,
    chain: {
      getLastUuid: sessionId => lastUuidBySession.get(sessionId),
      setLastUuid: (sessionId, uuid) => {
        lastUuidBySession.set(sessionId, uuid)
      },
    },
  }

  function getOrCreateSequentialAppend(
    sessionId: string,
  ): SequentialAppend {
    let sequentialAppend = sequentialAppendBySession.get(sessionId)
    if (!sequentialAppend) {
      sequentialAppend = dependencies.makeSequentialAppend(
        async (entry, url, headers) =>
          appendSessionLogWithRetry(applicationDependencies, {
            sessionId,
            entry,
            url,
            headers,
          }),
      )
      sequentialAppendBySession.set(sessionId, sequentialAppend)
    }
    return sequentialAppend
  }

  return {
    async appendSessionLog(sessionId, entry, url) {
      const sessionToken = dependencies.getAuthToken()
      if (!sessionToken) {
        dependencies.application.telemetry.debug(
          'No session token available for session persistence',
        )
        dependencies.application.telemetry.diagnostic(
          'error',
          'session_persist_fail_jwt_no_token',
        )
        return false
      }

      const headers = {
        Authorization: `Bearer ${sessionToken}`,
        'Content-Type': 'application/json',
      }
      return getOrCreateSequentialAppend(sessionId)(entry, url, headers)
    },

    async getSessionLogs(sessionId, url) {
      const sessionToken = dependencies.getAuthToken()
      if (!sessionToken) {
        dependencies.application.telemetry.debug(
          'No session token available for fetching session logs',
        )
        dependencies.application.telemetry.diagnostic(
          'error',
          'session_get_fail_no_token',
        )
        return null
      }

      return (await getSessionLogsForHydration(applicationDependencies, {
        sessionId,
        url,
        headers: { Authorization: `Bearer ${sessionToken}` },
      })) as Entry[] | null
    },

    async getSessionLogsViaOAuth(
      sessionId,
      accessToken,
      orgUuid,
    ) {
      const request = dependencies.createOAuthRequest(
        sessionId,
        accessToken,
        orgUuid,
      )
      dependencies.application.telemetry.debug(
        `[session-ingress] Fetching session logs from: ${request.url}`,
      )
      return (await fetchSessionLogsFromUrl(
        applicationDependencies,
        { sessionId, ...request },
      )) as Entry[] | null
    },

    async getTeleportEvents(sessionId, accessToken, orgUuid) {
      const request = dependencies.createTeleportRequest(
        sessionId,
        accessToken,
        orgUuid,
      )
      return (await fetchTeleportEventsUseCase(
        applicationDependencies,
        { sessionId, ...request },
      )) as Entry[] | null
    },

    clearSession(sessionId) {
      lastUuidBySession.delete(sessionId)
      sequentialAppendBySession.delete(sessionId)
    },

    clearAllSessions() {
      lastUuidBySession.clear()
      sequentialAppendBySession.clear()
    },
  }
}

const defaultSessionIngressService = createSessionIngressService({
  application: {
    requests: sessionIngressRequestClient,
    runtime: {
      inspectError: inspectSessionIngressError,
      serialize: jsonStringify,
      sleep: delayMs => sleep(delayMs),
    },
    telemetry: {
      debug: logForDebugging,
      error: logError,
      diagnostic: logForDiagnosticsNoPII,
    },
    policy: {
      shouldFetchAfterLastCompact: () =>
        isEnvTruthy(process.env.CLAUDE_AFTER_LAST_COMPACT),
    },
  },
  getAuthToken: getSessionIngressAuthToken,
  makeSequentialAppend: operation => sequential(operation),
  createOAuthRequest: createSessionIngressOAuthRequest,
  createTeleportRequest: createTeleportEventsRequest,
})

export const {
  appendSessionLog,
  clearAllSessions,
  clearSession,
  getSessionLogs,
  getSessionLogsViaOAuth,
  getTeleportEvents,
} = defaultSessionIngressService
