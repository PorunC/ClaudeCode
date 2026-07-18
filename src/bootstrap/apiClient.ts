import type Anthropic from '@anthropic-ai/sdk'
import type { ClientOptions } from '@anthropic-ai/sdk'
import type { ApiClientRequest } from '../application/ports/apiClient.js'
import { createAnthropicClient } from '../infrastructure/api/client.js'
import { getIsNonInteractiveSession, getSessionId } from './state.js'

/** Compose session state into the infrastructure API client request. */
export function getAnthropicClient(
  request: ApiClientRequest<ClientOptions['fetch']>,
): Promise<Anthropic> {
  return createAnthropicClient({
    ...request,
    sessionId: getSessionId(),
    isNonInteractiveSession: getIsNonInteractiveSession(),
  })
}

export { CLIENT_REQUEST_ID_HEADER } from '../infrastructure/api/client.js'
