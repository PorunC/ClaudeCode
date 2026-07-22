import axios from 'axios'
import { checkAndRefreshOAuthTokenIfNeeded } from '../../utils/auth.js'
import { getAuthHeaders, getUserAgent } from '../../utils/http.js'
import type {
  TranscriptShareRequest,
  TranscriptShareResult,
} from '../../application/feedback/submitTranscriptShare.js'

const TRANSCRIPT_SHARE_URL =
  'https://api.anthropic.com/api/claude_code_shared_session_transcripts'

export type TranscriptShareClientDependencies = Readonly<{
  refreshAuth(): Promise<void>
  getAuthHeaders(): {
    error?: unknown
    headers?: Record<string, string>
  }
  getUserAgent(): string
  post(
    url: string,
    body: unknown,
    options: { headers: Record<string, string>; timeout: number },
  ): Promise<{ status: number; data?: { transcript_id?: string } }>
}>

const defaultDependencies: TranscriptShareClientDependencies = {
  refreshAuth: checkAndRefreshOAuthTokenIfNeeded,
  getAuthHeaders,
  getUserAgent,
  post: (url, body, options) => axios.post(url, body, options),
}

/** Send a redacted transcript payload through the existing authenticated API. */
export async function sendTranscriptShareRequest(
  request: TranscriptShareRequest,
  dependencies: TranscriptShareClientDependencies = defaultDependencies,
): Promise<TranscriptShareResult> {
  await dependencies.refreshAuth()

  const authResult = dependencies.getAuthHeaders()
  if (authResult.error) {
    return { success: false }
  }

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'User-Agent': dependencies.getUserAgent(),
    ...authResult.headers,
  }

  const response = await dependencies.post(
    TRANSCRIPT_SHARE_URL,
    { content: request.content, appearance_id: request.appearanceId },
    { headers, timeout: 30000 },
  )

  if (response.status !== 200 && response.status !== 201) {
    return { success: false }
  }

  return {
    success: true,
    transcriptId: response.data?.transcript_id,
  }
}
