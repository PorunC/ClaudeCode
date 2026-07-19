import {
  APIConnectionError,
  APIError,
} from '@anthropic-ai/sdk'
import type { ApiRetryErrorInspection } from '../../application/api/retryRequest.js'
import { extractConnectionErrorDetails } from '../../shared/errors/apiErrorFormatting.js'
import { isAwsCredentialsProviderError } from '../../utils/aws.js'
import { isMockRateLimitError } from '../../services/rateLimitMocking.js'

function getHeader(
  headers: Headers | undefined,
  name: string,
): string | null {
  return headers?.get?.(name) ?? null
}

function getRetryAfter(error: unknown): string | null {
  return (
    ((error as { headers?: { 'retry-after'?: string } }).headers?.[
      'retry-after'
    ] ||
      // eslint-disable-next-line eslint-plugin-n/no-unsupported-features/node-builtins
      ((error as APIError).headers as Headers)?.get?.('retry-after')) ??
    null
  )
}

/** Normalize SDK-specific error shapes for the retry application flow. */
export function inspectApiRetryError(
  error: unknown,
): ApiRetryErrorInspection {
  const apiError = error instanceof APIError ? error : undefined
  const connectionDetails = extractConnectionErrorDetails(error)

  return {
    isError: error instanceof Error,
    isApiError: apiError !== undefined,
    isConnectionError: error instanceof APIConnectionError,
    isMockRateLimitError: apiError
      ? isMockRateLimitError(apiError)
      : false,
    isAwsCredentialsProviderError:
      isAwsCredentialsProviderError(error),
    status: apiError?.status,
    message:
      error instanceof Error ? error.message : String(error),
    eventMessage: (error as { message?: unknown } | null)?.message,
    eventStatus: (error as { status?: unknown } | null)?.status,
    connectionCode: connectionDetails?.code,
    retryAfter: getRetryAfter(error),
    shouldRetryHeader: getHeader(
      apiError?.headers,
      'x-should-retry',
    ),
    overageDisabledReason: getHeader(
      apiError?.headers,
      'anthropic-ratelimit-unified-overage-disabled-reason',
    ),
    rateLimitReset: getHeader(
      apiError?.headers,
      'anthropic-ratelimit-unified-reset',
    ),
  }
}

export function isApi529Error(error: unknown): boolean {
  if (!(error instanceof APIError)) return false
  return (
    error.status === 529 ||
    (error.message?.includes('"type":"overloaded_error"') ?? false)
  )
}
