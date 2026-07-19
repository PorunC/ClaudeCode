import { APIError, APIUserAbortError } from '@anthropic-ai/sdk'
import type { SystemAPIErrorMessage } from '../../types/message.js'
import { createSystemAPIErrorMessage } from '../messages/createSystemMessage.js'
import { disableKeepAlive } from '../../utils/proxy.js'
import { sleep } from '../../utils/sleep.js'

export function createApiUserAbortError(): APIUserAbortError {
  return new APIUserAbortError()
}

export async function sleepForApiRetry(
  delayMs: number,
  signal?: AbortSignal,
): Promise<void> {
  await sleep(delayMs, signal, {
    abortError: createApiUserAbortError,
  })
}

export function createApiRetryMessage(
  error: unknown,
  retryInMs: number,
  attempt: number,
  maxRetries: number,
): SystemAPIErrorMessage {
  return createSystemAPIErrorMessage(
    error as APIError,
    retryInMs,
    attempt,
    maxRetries,
  )
}

export function disableApiKeepAlive(): void {
  disableKeepAlive()
}
