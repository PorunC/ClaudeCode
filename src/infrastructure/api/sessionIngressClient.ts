import axios, {
  type AxiosError,
  type AxiosResponse,
} from 'axios'
import type {
  SessionIngressHeaders,
  SessionIngressHttpResponse,
  SessionIngressRequestPort,
} from '../../application/session/sessionIngress.js'
import { getOauthConfig } from '../../constants/oauth.js'
import { getOAuthHeaders } from '../../utils/teleport/api.js'

export type SessionIngressHttpClient = {
  put(
    url: string,
    data: unknown,
    config: Record<string, unknown>,
  ): Promise<AxiosResponse<unknown>>
  get(
    url: string,
    config: Record<string, unknown>,
  ): Promise<AxiosResponse<unknown>>
}

function projectResponse(
  response: AxiosResponse<unknown>,
): SessionIngressHttpResponse {
  return {
    status: response.status,
    statusText: response.statusText,
    data: response.data,
    headers: response.headers as unknown as Record<string, unknown>,
  }
}

export function createSessionIngressRequestClient(
  client: SessionIngressHttpClient,
): SessionIngressRequestPort {
  return {
    async appendLog({ url, entry, headers }) {
      const response = await client.put(url, entry, {
        headers,
        validateStatus: (status: number) => status < 500,
      })
      return projectResponse(response)
    },

    async fetchLogs({ url, headers, afterLastCompact }) {
      const response = await client.get(url, {
        headers,
        timeout: 20000,
        validateStatus: (status: number) => status < 500,
        params: afterLastCompact
          ? { after_last_compact: true }
          : undefined,
      })
      return projectResponse(response)
    },

    async fetchTeleportPage({ url, headers, limit, cursor }) {
      const params: Record<string, string | number> = { limit }
      if (cursor !== undefined) {
        params.cursor = cursor
      }
      const response = await client.get(url, {
        headers,
        params,
        timeout: 20000,
        validateStatus: (status: number) => status < 500,
      })
      return projectResponse(response)
    },
  }
}

export const sessionIngressRequestClient =
  createSessionIngressRequestClient(axios)

export function inspectSessionIngressError(error: unknown): {
  message?: unknown
  status?: unknown
} {
  const axiosError = error as AxiosError
  return {
    message: axiosError.message,
    status: axiosError.status,
  }
}

export function createSessionIngressOAuthRequest(
  sessionId: string,
  accessToken: string,
  orgUuid: string,
): { url: string; headers: SessionIngressHeaders } {
  return {
    url: `${getOauthConfig().BASE_API_URL}/v1/session_ingress/session/${sessionId}`,
    headers: {
      ...getOAuthHeaders(accessToken),
      'x-organization-uuid': orgUuid,
    },
  }
}

export function createTeleportEventsRequest(
  sessionId: string,
  accessToken: string,
  orgUuid: string,
): { url: string; headers: SessionIngressHeaders } {
  return {
    url: `${getOauthConfig().BASE_API_URL}/v1/code/sessions/${sessionId}/teleport-events`,
    headers: {
      ...getOAuthHeaders(accessToken),
      'x-organization-uuid': orgUuid,
    },
  }
}
