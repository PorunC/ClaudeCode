import { APIError } from '@anthropic-ai/sdk'
import {
  checkQuotaStatus as checkQuotaStatusFlow,
  type QuotaPreflightDependencies,
} from '../application/rateLimits/checkQuotaStatus.js'
import { requestQuotaStatusHeaders } from '../infrastructure/rateLimits/quotaClient.js'
import { isClaudeAISubscriber } from '../utils/auth.js'
import { getModelBetas } from '../utils/betas.js'
import { getSmallFastModel } from '../utils/model/model.js'
import { isEssentialTrafficOnly } from '../utils/privacyLevel.js'
import { shouldProcessRateLimits } from '../services/rateLimitMocking.js'
import { getAnthropicClient } from './apiClient.js'
import { getAPIMetadata } from './apiRequestMetadata.js'
import {
  extractQuotaStatusFromError,
  extractQuotaStatusFromHeaders,
} from './quotaState.js'
import { getIsNonInteractiveSession } from './state.js'

async function requestQuotaHeaders(): Promise<globalThis.Headers> {
  const model = getSmallFastModel()
  const client = await getAnthropicClient({
    maxRetries: 0,
    model,
    source: 'quota_check',
  })
  const betas = getModelBetas(model)
  return requestQuotaStatusHeaders({
    client,
    model,
    betas,
    metadata: getAPIMetadata(),
  })
}

const dependencies: QuotaPreflightDependencies<globalThis.Headers, APIError> = {
  isEssentialTrafficOnly,
  shouldProcessRateLimits: () =>
    shouldProcessRateLimits(isClaudeAISubscriber()),
  isNonInteractiveSession: getIsNonInteractiveSession,
  requestQuotaHeaders,
  applyHeaders: extractQuotaStatusFromHeaders,
  isApiError: (error): error is APIError => error instanceof APIError,
  applyApiError: extractQuotaStatusFromError,
}

export function checkQuotaStatus(): Promise<void> {
  return checkQuotaStatusFlow(dependencies)
}
