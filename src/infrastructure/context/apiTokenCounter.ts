import type Anthropic from '@anthropic-ai/sdk'
import type { BetaMessageParam as MessageParam } from '@anthropic-ai/sdk/resources/beta/messages/messages.mjs'
import type { CountTokensCommandInput } from '@aws-sdk/client-bedrock-runtime'
import { isToolReferenceBlock } from '../../domain/conversation/messageRules.js'
import { logError } from '../../utils/log.js'
import {
  createBedrockRuntimeClient,
  getInferenceProfileBackingModel,
  isFoundationModel,
} from '../../utils/model/bedrock.js'
import { jsonStringify } from '../../utils/slowOperations.js'

// The API requires max_tokens to be greater than thinking.budget_tokens.
const TOKEN_COUNT_THINKING_BUDGET = 1024
const TOKEN_COUNT_MAX_TOKENS = 2048

export type TokenCountRequest = {
  model: string
  messages: Anthropic.Beta.Messages.BetaMessageParam[]
  tools: Anthropic.Beta.Messages.BetaToolUnion[]
  betas: string[]
  containsThinking: boolean
}

export type FallbackTokenCountRequest = Omit<TokenCountRequest, 'messages'> & {
  messages: MessageParam[]
  metadata: { user_id: string }
  extraBody: Record<string, unknown>
}

type BedrockTokenCountClient = {
  send(command: unknown): Promise<{ inputTokens?: number }>
}

export type BedrockTokenCountRuntime = {
  createClient(): Promise<BedrockTokenCountClient>
  resolveModelId(model: string): Promise<string | null>
  createCommand(input: CountTokensCommandInput): Promise<unknown>
  stringify(value: unknown): string
  encode(value: string): Uint8Array
  reportError(error: unknown): void
}

const defaultBedrockRuntime: BedrockTokenCountRuntime = {
  createClient: async () =>
    (await createBedrockRuntimeClient()) as unknown as BedrockTokenCountClient,
  resolveModelId: model =>
    isFoundationModel(model)
      ? Promise.resolve(model)
      : getInferenceProfileBackingModel(model),
  createCommand: async input => {
    // Keep the AWS SDK off the startup path until Bedrock counting is used.
    const { CountTokensCommand } = await import(
      '@aws-sdk/client-bedrock-runtime'
    )
    return new CountTokensCommand(input)
  },
  stringify: jsonStringify,
  encode: value => new TextEncoder().encode(value),
  reportError: logError,
}

export function hasThinkingBlocks(
  messages: Anthropic.Beta.Messages.BetaMessageParam[],
): boolean {
  for (const message of messages) {
    if (message.role === 'assistant' && Array.isArray(message.content)) {
      for (const block of message.content) {
        if (
          typeof block === 'object' &&
          block !== null &&
          'type' in block &&
          (block.type === 'thinking' || block.type === 'redacted_thinking')
        ) {
          return true
        }
      }
    }
  }
  return false
}

/** Remove tool-search beta fields before using a standard Messages endpoint. */
export function stripToolSearchFieldsFromMessages(
  messages: Anthropic.Beta.Messages.BetaMessageParam[],
): Anthropic.Beta.Messages.BetaMessageParam[] {
  return messages.map(message => {
    if (!Array.isArray(message.content)) {
      return message
    }

    const normalizedContent = message.content.map(block => {
      if (block.type === 'tool_use') {
        const toolUse =
          block as Anthropic.Beta.Messages.BetaToolUseBlockParam & {
            caller?: unknown
          }
        return {
          type: 'tool_use' as const,
          id: toolUse.id,
          name: toolUse.name,
          input: toolUse.input,
        }
      }

      if (block.type === 'tool_result') {
        const toolResult =
          block as Anthropic.Beta.Messages.BetaToolResultBlockParam
        if (Array.isArray(toolResult.content)) {
          const filteredContent = (toolResult.content as unknown[]).filter(
            content => !isToolReferenceBlock(content),
          ) as typeof toolResult.content

          if (filteredContent.length === 0) {
            return {
              ...toolResult,
              content: [{ type: 'text' as const, text: '[tool references]' }],
            }
          }
          if (filteredContent.length !== toolResult.content.length) {
            return { ...toolResult, content: filteredContent }
          }
        }
      }

      return block
    })

    return { ...message, content: normalizedContent }
  })
}

export async function requestAnthropicTokenCount(
  client: Anthropic,
  request: TokenCountRequest,
): Promise<number | null> {
  const response = await client.beta.messages.countTokens({
    model: request.model,
    messages:
      // An otherwise empty request needs a message for accurate tool counting.
      request.messages.length > 0
        ? request.messages
        : [{ role: 'user', content: 'foo' }],
    tools: request.tools,
    ...(request.betas.length > 0 && { betas: request.betas }),
    ...(request.containsThinking && {
      thinking: {
        type: 'enabled',
        budget_tokens: TOKEN_COUNT_THINKING_BUDGET,
      },
    }),
  })

  return typeof response.input_tokens === 'number'
    ? response.input_tokens
    : null
}

export async function requestAnthropicFallbackTokenCount(
  client: Anthropic,
  request: FallbackTokenCountRequest,
): Promise<number> {
  // biome-ignore lint/plugin: token counting needs specialized parameters (thinking, betas) that sideQuery doesn't support
  const response = await client.beta.messages.create({
    model: request.model,
    max_tokens: request.containsThinking ? TOKEN_COUNT_MAX_TOKENS : 1,
    messages: request.messages,
    tools: request.tools.length > 0 ? request.tools : undefined,
    ...(request.betas.length > 0 && { betas: request.betas }),
    metadata: request.metadata,
    ...request.extraBody,
    ...(request.containsThinking && {
      thinking: {
        type: 'enabled',
        budget_tokens: TOKEN_COUNT_THINKING_BUDGET,
      },
    }),
  })

  return (
    response.usage.input_tokens +
    (response.usage.cache_creation_input_tokens || 0) +
    (response.usage.cache_read_input_tokens || 0)
  )
}

export function buildBedrockTokenCountRequestBody(
  request: TokenCountRequest,
): Record<string, unknown> {
  return {
    anthropic_version: 'bedrock-2023-05-31',
    messages:
      request.messages.length > 0
        ? request.messages
        : [{ role: 'user', content: 'foo' }],
    max_tokens: request.containsThinking ? TOKEN_COUNT_MAX_TOKENS : 1,
    ...(request.tools.length > 0 && { tools: request.tools }),
    ...(request.betas.length > 0 && { anthropic_beta: request.betas }),
    ...(request.containsThinking && {
      thinking: {
        type: 'enabled',
        budget_tokens: TOKEN_COUNT_THINKING_BUDGET,
      },
    }),
  }
}

export async function requestBedrockTokenCount(
  request: TokenCountRequest,
  runtime: BedrockTokenCountRuntime = defaultBedrockRuntime,
): Promise<number | null> {
  try {
    const client = await runtime.createClient()
    // CountTokens accepts a foundation model ID, not a profile or profile ARN.
    const modelId = await runtime.resolveModelId(request.model)
    if (!modelId) return null

    const body = runtime.encode(
      runtime.stringify(buildBedrockTokenCountRequestBody(request)),
    )
    const command = await runtime.createCommand({
      modelId,
      input: { invokeModel: { body } },
    })
    const response = await client.send(command)
    return response.inputTokens ?? null
  } catch (error) {
    runtime.reportError(error)
    return null
  }
}
