import type { Anthropic } from '@anthropic-ai/sdk'
import type { BetaMessageParam as MessageParam } from '@anthropic-ai/sdk/resources/beta/messages/messages.mjs'
import { VERTEX_COUNT_TOKENS_ALLOWED_BETAS } from '../constants/betas.js'
import {
  hasThinkingBlocks,
  requestAnthropicFallbackTokenCount,
  requestAnthropicTokenCount,
  requestBedrockTokenCount,
  stripToolSearchFieldsFromMessages,
} from '../infrastructure/context/apiTokenCounter.js'
import { withTokenCountVCR } from '../infrastructure/context/tokenCountVcr.js'
import { getModelBetas } from '../utils/betas.js'
import { getVertexRegionForModel, isEnvTruthy } from '../utils/envUtils.js'
import { logError } from '../utils/log.js'
import {
  getDefaultSonnetModel,
  getMainLoopModel,
  getSmallFastModel,
  normalizeModelStringForAPI,
} from '../utils/model/model.js'
import { getAPIProvider } from '../utils/model/providers.js'
import { getAnthropicClient } from './apiClient.js'
import { getExtraBodyParams } from './apiRequestBody.js'
import { getAPIMetadata } from './apiRequestMetadata.js'

export async function countTokensWithAPI(
  content: string,
): Promise<number | null> {
  if (!content) return 0

  return countMessagesTokensWithAPI(
    [{ role: 'user', content }],
    [],
  )
}

export async function countMessagesTokensWithAPI(
  messages: Anthropic.Beta.Messages.BetaMessageParam[],
  tools: Anthropic.Beta.Messages.BetaToolUnion[],
): Promise<number | null> {
  return withTokenCountVCR(messages, tools, async () => {
    try {
      const model = getMainLoopModel()
      const betas = getModelBetas(model)
      const containsThinking = hasThinkingBlocks(messages)

      if (getAPIProvider() === 'bedrock') {
        return requestBedrockTokenCount({
          model: normalizeModelStringForAPI(model),
          messages,
          tools,
          betas,
          containsThinking,
        })
      }

      const client = await getAnthropicClient({
        maxRetries: 1,
        model,
        source: 'count_tokens',
      })
      const filteredBetas =
        getAPIProvider() === 'vertex'
          ? betas.filter(beta =>
              VERTEX_COUNT_TOKENS_ALLOWED_BETAS.has(beta),
            )
          : betas

      return requestAnthropicTokenCount(client, {
        model: normalizeModelStringForAPI(model),
        messages,
        tools,
        betas: filteredBetas,
        containsThinking,
      })
    } catch (error) {
      logError(error)
      return null
    }
  })
}

/**
 * Use a low-output Messages request when the provider count endpoint fails.
 * Haiku is preferred, except Vertex global and provider paths where the
 * available Haiku model cannot accept thinking blocks.
 */
export async function countTokensViaHaikuFallback(
  messages: Anthropic.Beta.Messages.BetaMessageParam[],
  tools: Anthropic.Beta.Messages.BetaToolUnion[],
): Promise<number | null> {
  const containsThinking = hasThinkingBlocks(messages)
  const isVertexGlobalEndpoint =
    isEnvTruthy(process.env.CLAUDE_CODE_USE_VERTEX) &&
    getVertexRegionForModel(getSmallFastModel()) === 'global'
  const isBedrockWithThinking =
    isEnvTruthy(process.env.CLAUDE_CODE_USE_BEDROCK) && containsThinking
  const isVertexWithThinking =
    isEnvTruthy(process.env.CLAUDE_CODE_USE_VERTEX) && containsThinking
  // A non-Haiku model fails in 1P unless this request uses the CLI prompt prefix.
  // getSmallFastModel also preserves Bedrock global inference-profile overrides.
  const model =
    isVertexGlobalEndpoint || isBedrockWithThinking || isVertexWithThinking
      ? getDefaultSonnetModel()
      : getSmallFastModel()
  const client = await getAnthropicClient({
    maxRetries: 1,
    model,
    source: 'count_tokens',
  })

  const normalizedMessages = stripToolSearchFieldsFromMessages(messages)
  const messagesToSend: MessageParam[] =
    normalizedMessages.length > 0
      ? (normalizedMessages as MessageParam[])
      : [{ role: 'user', content: 'count' }]
  const betas = getModelBetas(model)
  const filteredBetas =
    getAPIProvider() === 'vertex'
      ? betas.filter(beta => VERTEX_COUNT_TOKENS_ALLOWED_BETAS.has(beta))
      : betas

  return requestAnthropicFallbackTokenCount(client, {
    model: normalizeModelStringForAPI(model),
    messages: messagesToSend,
    tools,
    betas: filteredBetas,
    containsThinking,
    metadata: getAPIMetadata(),
    extraBody: getExtraBodyParams(),
  })
}
