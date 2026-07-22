import axios from 'axios'
import { checkAndRefreshOAuthTokenIfNeeded } from '../../utils/auth.js'
import { getAuthHeaders, getUserAgent } from '../../utils/http.js'
import { logError } from '../../utils/log.js'
import { jsonStringify } from '../../utils/slowOperations.js'
import { redactSensitiveInfo } from '../../shared/security/redactSensitiveInfo.js'
import type { FeedbackSubmissionResult } from '../../application/feedback/submitFeedback.js'

const FEEDBACK_URL = 'https://api.anthropic.com/api/claude_cli_feedback'

type FeedbackResponseData = {
  feedback_id?: string
}

type AxiosErrorResponse = {
  status?: number
  data?: unknown
}

export type FeedbackClientDependencies = Readonly<{
  refreshAuth(): Promise<void>
  getAuthHeaders(): {
    error?: unknown
    headers?: Record<string, string>
  }
  getUserAgent(): string
  post(
    url: string,
    body: unknown,
    options: {
      headers: Record<string, string>
      timeout: number
      signal?: AbortSignal
    },
  ): Promise<{ status: number; data?: FeedbackResponseData }>
  isCancel(error: unknown): boolean
  getAxiosErrorResponse(error: unknown): AxiosErrorResponse | undefined
  stringify(value: unknown): string
  redact(text: string): string
  logError(error: Error): void
}>

const defaultDependencies: FeedbackClientDependencies = {
  refreshAuth: checkAndRefreshOAuthTokenIfNeeded,
  getAuthHeaders,
  getUserAgent,
  post: (url, body, options) => axios.post(url, body, options),
  isCancel: axios.isCancel,
  getAxiosErrorResponse: error => {
    if (!axios.isAxiosError(error)) return undefined
    return {
      status: error.response?.status,
      data: error.response?.data,
    }
  },
  stringify: jsonStringify,
  redact: redactSensitiveInfo,
  logError,
}

function sanitizeAndLogError(
  error: unknown,
  dependencies: FeedbackClientDependencies,
): void {
  if (error instanceof Error) {
    const safeError = new Error(dependencies.redact(error.message))
    if (error.stack) {
      safeError.stack = dependencies.redact(error.stack)
    }
    dependencies.logError(safeError)
    return
  }
  dependencies.logError(new Error(dependencies.redact(String(error))))
}

/** Submit a feedback report through the existing authenticated HTTP endpoint. */
export async function sendFeedbackRequest(
  data: unknown,
  signal?: AbortSignal,
  overrides: Partial<FeedbackClientDependencies> = {},
): Promise<FeedbackSubmissionResult> {
  const dependencies = { ...defaultDependencies, ...overrides }
  try {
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
      FEEDBACK_URL,
      { content: dependencies.stringify(data) },
      { headers, timeout: 30000, signal },
    )

    if (response.status === 200) {
      if (response.data?.feedback_id) {
        return { success: true, feedbackId: response.data.feedback_id }
      }
      sanitizeAndLogError(
        new Error('Failed to submit feedback: request did not return feedback_id'),
        dependencies,
      )
      return { success: false }
    }

    sanitizeAndLogError(
      new Error(`Failed to submit feedback:${response.status}`),
      dependencies,
    )
    return { success: false }
  } catch (error) {
    if (dependencies.isCancel(error)) {
      return { success: false }
    }

    const response = dependencies.getAxiosErrorResponse(error)
    const responseData = response?.data as {
      error?: { type?: string; message?: string }
    } | undefined
    if (
      response?.status === 403 &&
      responseData?.error?.type === 'permission_error' &&
      responseData.error.message?.includes('Custom data retention settings')
    ) {
      sanitizeAndLogError(
        new Error(
          'Cannot submit feedback because custom data retention settings are enabled',
        ),
        dependencies,
      )
      return { success: false, isZdrOrg: true }
    }

    sanitizeAndLogError(error, dependencies)
    return { success: false }
  }
}
