export type GlobalCacheStrategy =
  | 'tool_based'
  | 'system_prompt'
  | 'none'

export type ApiQueryTracking = {
  chainId: string
  depth: number
}

export type ApiInvocation = {
  invokingRequestId: string
  invocationKind: 'spawn' | 'resume' | undefined
}

export type ApiEnvironmentMetadata = {
  baseUrl?: string
  envModel?: string
  envSmallFastModel?: string
}

export type ApiUsage = {
  input_tokens: number
  output_tokens: number
  cache_read_input_tokens?: number
  cache_creation_input_tokens?: number
  [key: string]: unknown
}

export type ApiTelemetryMetadata = Record<string, unknown>

export type ApiOutputBlock = {
  type?: string
  text?: string
  thinking?: string
  input?: unknown
  name?: string
  [key: string]: unknown
}

export type ApiAssistantMessage = {
  message: {
    content: ApiOutputBlock[]
  }
}

export type ApiResponseContentMetrics = {
  textContentLength?: number
  thinkingContentLength?: number
  toolUseContentLengths?: Record<string, number>
  connectorTextBlockCount?: number
}

export type ApiTracingOutput = {
  modelOutput?: string
  thinkingOutput?: string
  hasToolCall?: boolean
}

export function buildApiQueryMetadata(input: {
  model: string
  messagesLength: number
  temperature: number
  provider: string
  buildAgeMins?: number
  betas?: string[]
  permissionMode?: string
  querySource: string
  queryTracking?: ApiQueryTracking
  thinkingType?: 'adaptive' | 'enabled' | 'disabled'
  effortValue?: string | null
  fastMode?: boolean
  previousRequestId?: string | null
  environment: ApiEnvironmentMetadata
}): ApiTelemetryMetadata {
  return {
    model: input.model,
    messagesLength: input.messagesLength,
    temperature: input.temperature,
    provider: input.provider,
    buildAgeMins: input.buildAgeMins,
    ...(input.betas?.length
      ? { betas: input.betas.join(',') }
      : {}),
    permissionMode: input.permissionMode,
    querySource: input.querySource,
    ...(input.queryTracking
      ? {
          queryChainId: input.queryTracking.chainId,
          queryDepth: input.queryTracking.depth,
        }
      : {}),
    thinkingType: input.thinkingType,
    effortValue: input.effortValue,
    fastMode: input.fastMode,
    ...(input.previousRequestId
      ? { previousRequestId: input.previousRequestId }
      : {}),
    ...input.environment,
  }
}

export function buildApiErrorMetadata(input: {
  model: string
  errorMessage: string
  status?: string
  errorType: string
  messageCount: number
  messageTokens?: number
  durationMs: number
  durationMsIncludingRetries: number
  attempt: number
  provider: string
  requestId?: string | null
  invocation?: ApiInvocation
  clientRequestId?: string
  didFallBackToNonStreaming?: boolean
  promptCategory?: string
  gateway?: string
  queryTracking?: ApiQueryTracking
  querySource?: string
  fastMode?: boolean
  previousRequestId?: string | null
  environment: ApiEnvironmentMetadata
}): ApiTelemetryMetadata {
  return {
    model: input.model,
    error: input.errorMessage,
    status: input.status,
    errorType: input.errorType,
    messageCount: input.messageCount,
    messageTokens: input.messageTokens,
    durationMs: input.durationMs,
    durationMsIncludingRetries: input.durationMsIncludingRetries,
    attempt: input.attempt,
    provider: input.provider,
    requestId: input.requestId || undefined,
    ...(input.invocation
      ? {
          invokingRequestId: input.invocation.invokingRequestId,
          invocationKind: input.invocation.invocationKind,
        }
      : {}),
    clientRequestId: input.clientRequestId || undefined,
    didFallBackToNonStreaming: input.didFallBackToNonStreaming,
    ...(input.promptCategory
      ? { promptCategory: input.promptCategory }
      : {}),
    ...(input.gateway ? { gateway: input.gateway } : {}),
    ...(input.queryTracking
      ? {
          queryChainId: input.queryTracking.chainId,
          queryDepth: input.queryTracking.depth,
        }
      : {}),
    ...(input.querySource ? { querySource: input.querySource } : {}),
    fastMode: input.fastMode,
    ...(input.previousRequestId
      ? { previousRequestId: input.previousRequestId }
      : {}),
    ...input.environment,
  }
}

export function measureApiResponseContent(
  messages: ApiAssistantMessage[] | undefined,
  dependencies: {
    isConnectorTextBlock(block: ApiOutputBlock): boolean
    serialize(value: unknown): string
    sanitizeToolName(name: string): string
  },
): ApiResponseContentMetrics {
  if (!messages) return {}

  let textLength = 0
  let thinkingLength = 0
  let hasToolUse = false
  const toolLengths: Record<string, number> = {}
  let connectorCount = 0

  for (const message of messages) {
    for (const block of message.message.content) {
      if (block.type === 'text') {
        textLength += block.text!.length
      } else if (dependencies.isConnectorTextBlock(block)) {
        connectorCount += 1
      } else if (block.type === 'thinking') {
        thinkingLength += block.thinking!.length
      } else if (
        block.type === 'tool_use' ||
        block.type === 'server_tool_use' ||
        block.type === 'mcp_tool_use'
      ) {
        const inputLength = dependencies.serialize(block.input).length
        const sanitizedName = dependencies.sanitizeToolName(block.name!)
        toolLengths[sanitizedName] =
          (toolLengths[sanitizedName] ?? 0) + inputLength
        hasToolUse = true
      }
    }
  }

  return {
    textContentLength: textLength,
    thinkingContentLength:
      thinkingLength > 0 ? thinkingLength : undefined,
    toolUseContentLengths: hasToolUse ? toolLengths : undefined,
    connectorTextBlockCount:
      connectorCount > 0 ? connectorCount : undefined,
  }
}

export function buildApiSuccessMetadata(
  input: {
    model: string
    preNormalizedModel: string
    betas?: string[]
    messageCount: number
    messageTokens: number
    usage: ApiUsage
    durationMs: number
    durationMsIncludingRetries: number
    attempt: number
    ttftMs: number | null
    buildAgeMins?: number
    provider: string
    requestId: string | null
    invocation?: ApiInvocation
    stopReason: string | null
    costUSD: number
    didFallBackToNonStreaming: boolean
    isNonInteractiveSession: boolean
    hasPrintFlag: boolean
    isTTY: boolean
    querySource: string
    gateway?: string
    queryTracking?: ApiQueryTracking
    permissionMode?: string
    globalCacheStrategy?: GlobalCacheStrategy
    contentMetrics: ApiResponseContentMetrics
    toolUseContentLengthsJson?: string
    fastMode?: boolean
    featureMetadata: ApiTelemetryMetadata
    previousRequestId?: string | null
    isPostCompaction: boolean
    environment: ApiEnvironmentMetadata
    timeSinceLastApiCallMs?: number
  }
): ApiTelemetryMetadata {
  const metrics = input.contentMetrics
  return {
    model: input.model,
    ...(input.preNormalizedModel !== input.model
      ? { preNormalizedModel: input.preNormalizedModel }
      : {}),
    ...(input.betas?.length ? { betas: input.betas.join(',') } : {}),
    messageCount: input.messageCount,
    messageTokens: input.messageTokens,
    inputTokens: input.usage.input_tokens,
    outputTokens: input.usage.output_tokens,
    cachedInputTokens: input.usage.cache_read_input_tokens ?? 0,
    uncachedInputTokens:
      input.usage.cache_creation_input_tokens ?? 0,
    durationMs: input.durationMs,
    durationMsIncludingRetries: input.durationMsIncludingRetries,
    attempt: input.attempt,
    ttftMs: input.ttftMs ?? undefined,
    buildAgeMins: input.buildAgeMins,
    provider: input.provider,
    requestId: input.requestId ?? undefined,
    ...(input.invocation
      ? {
          invokingRequestId: input.invocation.invokingRequestId,
          invocationKind: input.invocation.invocationKind,
        }
      : {}),
    stop_reason: input.stopReason ?? undefined,
    costUSD: input.costUSD,
    didFallBackToNonStreaming: input.didFallBackToNonStreaming,
    isNonInteractiveSession: input.isNonInteractiveSession,
    print: input.hasPrintFlag,
    isTTY: input.isTTY,
    querySource: input.querySource,
    ...(input.gateway ? { gateway: input.gateway } : {}),
    ...(input.queryTracking
      ? {
          queryChainId: input.queryTracking.chainId,
          queryDepth: input.queryTracking.depth,
        }
      : {}),
    permissionMode: input.permissionMode,
    ...(input.globalCacheStrategy
      ? { globalCacheStrategy: input.globalCacheStrategy }
      : {}),
    ...(metrics.textContentLength !== undefined
      ? { textContentLength: metrics.textContentLength }
      : {}),
    ...(metrics.thinkingContentLength !== undefined
      ? { thinkingContentLength: metrics.thinkingContentLength }
      : {}),
    ...(input.toolUseContentLengthsJson !== undefined
      ? {
          toolUseContentLengths: input.toolUseContentLengthsJson,
        }
      : {}),
    ...(metrics.connectorTextBlockCount !== undefined
      ? { connectorTextBlockCount: metrics.connectorTextBlockCount }
      : {}),
    fastMode: input.fastMode,
    ...input.featureMetadata,
    ...(input.previousRequestId
      ? { previousRequestId: input.previousRequestId }
      : {}),
    ...(input.isPostCompaction
      ? { isPostCompaction: input.isPostCompaction }
      : {}),
    ...input.environment,
    timeSinceLastApiCallMs: input.timeSinceLastApiCallMs,
  }
}

export function extractApiModelOutput(
  messages: ApiAssistantMessage[] | undefined,
  enabled: boolean,
): string | undefined {
  if (!enabled || !messages) return undefined
  return (
    messages
      .flatMap(message =>
        message.message.content
          .filter(block => block.type === 'text')
          .map(block => block.text!),
      )
      .join('\n') || undefined
  )
}

export function extractApiThinkingOutput(
  messages: ApiAssistantMessage[],
): string | undefined {
  return (
    messages
      .flatMap(message =>
        message.message.content
          .filter(block => block.type === 'thinking')
          .map(block => block.thinking!),
      )
      .join('\n') || undefined
  )
}

export function hasApiToolCall(messages: ApiAssistantMessage[]): boolean {
  return messages.some(message =>
    message.message.content.some(block => block.type === 'tool_use'),
  )
}
