import { APIError } from '@anthropic-ai/sdk'
import type { ApiErrorInspection } from '../../application/telemetry/apiLogging.js'
import { extractConnectionErrorDetails } from '../../shared/errors/apiErrorFormatting.js'
import { classifyAPIError } from '../../services/api/errors.js'

export function getApiErrorHeaders(
  error: unknown,
  fallback?: unknown,
): Headers | undefined {
  return error instanceof APIError && error.headers
    ? error.headers
    : (fallback as Headers | undefined)
}

/** Normalize SDK and connection failures for the API logging use case. */
export function inspectApiError(error: unknown): ApiErrorInspection {
  let message: string
  if (error instanceof APIError) {
    const body = error.error as
      | { error?: { message?: string } }
      | undefined
    message = body?.error?.message
      ? body.error.message
      : error instanceof Error
        ? error.message
        : String(error)
  } else {
    message = error instanceof Error ? error.message : String(error)
  }

  return {
    message,
    status:
      error instanceof APIError ? String(error.status) : undefined,
    errorType: classifyAPIError(error),
    connectionDetails: extractConnectionErrorDetails(error),
  }
}
