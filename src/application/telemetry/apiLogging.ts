import {
  buildApiErrorMetadata,
  buildApiQueryMetadata,
  buildApiSuccessMetadata,
  type ApiAssistantMessage,
  type ApiEnvironmentMetadata,
  type ApiInvocation,
  type ApiQueryTracking,
  type ApiResponseContentMetrics,
  type ApiTelemetryMetadata,
  type ApiTracingOutput,
  type ApiUsage,
  type GlobalCacheStrategy,
} from '../../domain/telemetry/apiLogging.js'

type LogLevel = { level: 'error' }

export type LogApiQueryInput = {
  model: string
  messagesLength: number
  temperature: number
  betas?: string[]
  permissionMode?: string
  querySource: string
  queryTracking?: ApiQueryTracking
  thinkingType?: 'adaptive' | 'enabled' | 'disabled'
  effortValue?: string | null
  fastMode?: boolean
  previousRequestId?: string | null
}

export type LogApiQueryDependencies = {
  getProvider(): string
  getBuildAgeMinutes(): number | undefined
  getEnvironmentMetadata(): ApiEnvironmentMetadata
  recordEvent(eventName: string, metadata: ApiTelemetryMetadata): void
}

export function logApiQuery(
  dependencies: LogApiQueryDependencies,
  input: LogApiQueryInput,
): void {
  dependencies.recordEvent(
    'tengu_api_query',
    buildApiQueryMetadata({
      ...input,
      provider: dependencies.getProvider(),
      buildAgeMins: dependencies.getBuildAgeMinutes(),
      environment: dependencies.getEnvironmentMetadata(),
    }),
  )
}

export type ApiConnectionDetails = {
  code: string
  message: string
  isSSLError: boolean
}

export type ApiErrorInspection = {
  message: string
  status?: string
  errorType: string
  connectionDetails: ApiConnectionDetails | null
}

export type LogApiErrorInput = {
  error: unknown
  model: string
  messageCount: number
  messageTokens?: number
  durationMs: number
  durationMsIncludingRetries: number
  attempt: number
  requestId?: string | null
  clientRequestId?: string
  didFallBackToNonStreaming?: boolean
  promptCategory?: string
  headers?: unknown
  queryTracking?: ApiQueryTracking
  querySource?: string
  llmSpan?: unknown
  fastMode?: boolean
  previousRequestId?: string | null
}

export type LogApiErrorDependencies = {
  getBaseUrl(): string | undefined
  getErrorHeaders(error: unknown, fallback?: unknown): unknown
  detectGateway(input: {
    headers?: unknown
    baseUrl?: string
  }): string | undefined
  inspectError(error: unknown): ApiErrorInspection
  consumeInvocation(): ApiInvocation | undefined
  getProvider(): string
  getEnvironmentMetadata(): ApiEnvironmentMetadata
  logDebug(message: string, options: LogLevel): void
  logError(error: unknown): void
  recordEvent(eventName: string, metadata: ApiTelemetryMetadata): void
  recordOpenTelemetry(
    eventName: string,
    metadata: Record<string, string | undefined>,
  ): Promise<void>
  endSpan(span: unknown, metadata: ApiTelemetryMetadata): void
  getTeleportInfo(): {
    isTeleported: boolean
    hasLoggedFirstMessage: boolean
    sessionId: string | null
  } | null
  markFirstTeleportMessageLogged(): void
}

export function logApiError(
  dependencies: LogApiErrorDependencies,
  input: LogApiErrorInput,
): void {
  const gateway = dependencies.detectGateway({
    headers: dependencies.getErrorHeaders(input.error, input.headers),
    baseUrl: dependencies.getBaseUrl(),
  })
  const inspection = dependencies.inspectError(input.error)

  if (inspection.connectionDetails) {
    const sslLabel = inspection.connectionDetails.isSSLError
      ? ' (SSL error)'
      : ''
    dependencies.logDebug(
      `Connection error details: code=${inspection.connectionDetails.code}${sslLabel}, message=${inspection.connectionDetails.message}`,
      { level: 'error' },
    )
  }

  const invocation = dependencies.consumeInvocation()
  if (input.clientRequestId) {
    dependencies.logDebug(
      `API error x-client-request-id=${input.clientRequestId} (give this to the API team for server-log lookup)`,
      { level: 'error' },
    )
  }

  dependencies.logError(input.error)
  dependencies.recordEvent(
    'tengu_api_error',
    buildApiErrorMetadata({
      ...input,
      errorMessage: inspection.message,
      status: inspection.status,
      errorType: inspection.errorType,
      provider: dependencies.getProvider(),
      invocation,
      gateway,
      environment: dependencies.getEnvironmentMetadata(),
    }),
  )

  void dependencies.recordOpenTelemetry('api_error', {
    model: input.model,
    error: inspection.message,
    status_code: String(inspection.status),
    duration_ms: String(input.durationMs),
    attempt: String(input.attempt),
    speed: input.fastMode ? 'fast' : 'normal',
  })
  dependencies.endSpan(input.llmSpan, {
    success: false,
    statusCode: inspection.status
      ? parseInt(inspection.status)
      : undefined,
    error: inspection.message,
    attempt: input.attempt,
  })

  const teleportInfo = dependencies.getTeleportInfo()
  if (teleportInfo?.isTeleported && !teleportInfo.hasLoggedFirstMessage) {
    dependencies.recordEvent('tengu_teleport_first_message_error', {
      session_id: teleportInfo.sessionId,
      error_type: inspection.errorType,
    })
    dependencies.markFirstTeleportMessageLogged()
  }
}

export type LogApiSuccessInput = {
  model: string
  preNormalizedModel: string
  start: number
  startIncludingRetries: number
  ttftMs: number | null
  usage: ApiUsage
  attempt: number
  messageCount: number
  messageTokens: number
  requestId: string | null
  stopReason: string | null
  didFallBackToNonStreaming: boolean
  querySource: string
  headers?: unknown
  costUSD: number
  queryTracking?: ApiQueryTracking
  permissionMode?: string
  newMessages?: ApiAssistantMessage[]
  llmSpan?: unknown
  globalCacheStrategy?: GlobalCacheStrategy
  requestSetupMs?: number
  attemptStartTimes?: number[]
  fastMode?: boolean
  previousRequestId?: string | null
  betas?: string[]
}

export type LogApiSuccessDependencies = {
  getBaseUrl(): string | undefined
  detectGateway(input: {
    headers?: unknown
    baseUrl?: string
  }): string | undefined
  measureResponseContent(
    messages?: ApiAssistantMessage[],
  ): ApiResponseContentMetrics
  nowMs(): number
  addDurations(total: number, withoutRetries: number): void
  getIsNonInteractiveSession(): boolean
  consumePostCompaction(): boolean
  hasPrintFlag(): boolean
  isTTY(): boolean
  getLastCompletionTimestamp(): number | null
  consumeInvocation(): ApiInvocation | undefined
  getBuildAgeMinutes(): number | undefined
  getProvider(): string
  getFeatureMetadata(usage: ApiUsage): ApiTelemetryMetadata
  getEnvironmentMetadata(): ApiEnvironmentMetadata
  serialize(value: unknown): string
  recordEvent(eventName: string, metadata: ApiTelemetryMetadata): void
  setLastCompletionTimestamp(timestamp: number): void
  recordOpenTelemetry(
    eventName: string,
    metadata: Record<string, string | undefined>,
  ): Promise<void>
  isBetaTracingEnabled(): boolean
  getTracingOutput(
    messages: ApiAssistantMessage[] | undefined,
    enabled: boolean,
  ): ApiTracingOutput
  endSpan(span: unknown, metadata: ApiTelemetryMetadata): void
  getTeleportInfo(): {
    isTeleported: boolean
    hasLoggedFirstMessage: boolean
    sessionId: string | null
  } | null
  markFirstTeleportMessageLogged(): void
}

export function logApiSuccessAndDuration(
  dependencies: LogApiSuccessDependencies,
  input: LogApiSuccessInput,
): void {
  const gateway = dependencies.detectGateway({
    headers: input.headers,
    baseUrl: dependencies.getBaseUrl(),
  })
  const contentMetrics = dependencies.measureResponseContent(
    input.newMessages,
  )
  const durationMs = dependencies.nowMs() - input.start
  const durationMsIncludingRetries =
    dependencies.nowMs() - input.startIncludingRetries
  dependencies.addDurations(durationMsIncludingRetries, durationMs)

  const isNonInteractiveSession =
    dependencies.getIsNonInteractiveSession()
  const isPostCompaction = dependencies.consumePostCompaction()
  const hasPrintFlag = dependencies.hasPrintFlag()
  const now = dependencies.nowMs()
  const lastCompletion = dependencies.getLastCompletionTimestamp()
  const timeSinceLastApiCallMs =
    lastCompletion !== null ? now - lastCompletion : undefined
  const invocation = dependencies.consumeInvocation()
  const buildAgeMins = dependencies.getBuildAgeMinutes()
  const provider = dependencies.getProvider()
  const isTTY = dependencies.isTTY()
  const toolUseContentLengthsJson =
    contentMetrics.toolUseContentLengths === undefined
      ? undefined
      : dependencies.serialize(contentMetrics.toolUseContentLengths)
  const featureMetadata = dependencies.getFeatureMetadata(input.usage)
  const environment = dependencies.getEnvironmentMetadata()

  dependencies.recordEvent(
    'tengu_api_success',
    buildApiSuccessMetadata({
      ...input,
      durationMs,
      durationMsIncludingRetries,
      buildAgeMins,
      provider,
      invocation,
      isNonInteractiveSession,
      hasPrintFlag,
      isTTY,
      gateway,
      contentMetrics,
      toolUseContentLengthsJson,
      featureMetadata,
      isPostCompaction,
      environment,
      timeSinceLastApiCallMs,
    }),
  )
  dependencies.setLastCompletionTimestamp(now)

  void dependencies.recordOpenTelemetry('api_request', {
    model: input.model,
    input_tokens: String(input.usage.input_tokens),
    output_tokens: String(input.usage.output_tokens),
    cache_read_tokens: String(input.usage.cache_read_input_tokens),
    cache_creation_tokens: String(
      input.usage.cache_creation_input_tokens,
    ),
    cost_usd: String(input.costUSD),
    duration_ms: String(durationMs),
    speed: input.fastMode ? 'fast' : 'normal',
  })

  const tracingOutput = dependencies.getTracingOutput(
    input.newMessages,
    dependencies.isBetaTracingEnabled(),
  )
  dependencies.endSpan(input.llmSpan, {
    success: true,
    inputTokens: input.usage.input_tokens,
    outputTokens: input.usage.output_tokens,
    cacheReadTokens: input.usage.cache_read_input_tokens,
    cacheCreationTokens: input.usage.cache_creation_input_tokens,
    attempt: input.attempt,
    ...tracingOutput,
    ttftMs: input.ttftMs ?? undefined,
    requestSetupMs: input.requestSetupMs,
    attemptStartTimes: input.attemptStartTimes,
  })

  const teleportInfo = dependencies.getTeleportInfo()
  if (teleportInfo?.isTeleported && !teleportInfo.hasLoggedFirstMessage) {
    dependencies.recordEvent('tengu_teleport_first_message_success', {
      session_id: teleportInfo.sessionId,
    })
    dependencies.markFirstTeleportMessageLogged()
  }
}
