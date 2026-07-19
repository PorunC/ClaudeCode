import { describe, expect, test } from 'bun:test'
import {
  logApiError,
  logApiQuery,
  logApiSuccessAndDuration,
  type LogApiErrorDependencies,
  type LogApiQueryDependencies,
  type LogApiSuccessDependencies,
} from './apiLogging.js'

describe('API logging application flow', () => {
  test('collects query runtime metadata before recording the event', () => {
    const order: string[] = []
    const events: unknown[] = []
    const dependencies: LogApiQueryDependencies = {
      getProvider() {
        order.push('provider')
        return 'firstParty'
      },
      getBuildAgeMinutes() {
        order.push('build-age')
        return 10
      },
      getEnvironmentMetadata() {
        order.push('environment')
        return { envModel: 'env-model' }
      },
      recordEvent(eventName, metadata) {
        order.push(`event:${eventName}`)
        events.push(metadata)
      },
    }

    logApiQuery(dependencies, {
      model: 'claude',
      messagesLength: 2,
      temperature: 1,
      querySource: 'sdk',
    })

    expect(order).toEqual([
      'provider',
      'build-age',
      'environment',
      'event:tengu_api_query',
    ])
    expect(events).toHaveLength(1)
  })

  test('preserves API error logging, tracing, and teleport order', () => {
    const order: string[] = []
    const events: Array<{ name: string; metadata: unknown }> = []
    const dependencies: LogApiErrorDependencies = {
      getBaseUrl() {
        order.push('base-url')
        return 'https://gateway.example.test'
      },
      getErrorHeaders(_error, fallback) {
        order.push('headers')
        return fallback
      },
      detectGateway() {
        order.push('gateway')
        return 'litellm'
      },
      inspectError() {
        order.push('inspect')
        return {
          message: 'connection failed',
          status: '503',
          errorType: 'server_error',
          connectionDetails: {
            code: 'CERT_HAS_EXPIRED',
            message: 'expired',
            isSSLError: true,
          },
        }
      },
      consumeInvocation() {
        order.push('invocation')
        return {
          invokingRequestId: 'parent-request',
          invocationKind: 'spawn',
        }
      },
      getProvider() {
        order.push('provider')
        return 'firstParty'
      },
      getEnvironmentMetadata() {
        order.push('environment')
        return {}
      },
      logDebug(message) {
        order.push(`debug:${message}`)
      },
      logError() {
        order.push('log-error')
      },
      recordEvent(name, metadata) {
        order.push(`event:${name}`)
        events.push({ name, metadata })
      },
      async recordOpenTelemetry(name) {
        order.push(`otel:${name}`)
      },
      endSpan() {
        order.push('span')
      },
      getTeleportInfo() {
        order.push('teleport')
        return {
          isTeleported: true,
          hasLoggedFirstMessage: false,
          sessionId: 'session-1',
        }
      },
      markFirstTeleportMessageLogged() {
        order.push('mark-teleport')
      },
    }

    logApiError(dependencies, {
      error: new Error('failed'),
      model: 'claude',
      messageCount: 2,
      durationMs: 10,
      durationMsIncludingRetries: 20,
      attempt: 2,
      clientRequestId: 'client-request',
      headers: {},
      llmSpan: {},
      fastMode: true,
    })

    expect(order).toEqual([
      'headers',
      'base-url',
      'gateway',
      'inspect',
      'debug:Connection error details: code=CERT_HAS_EXPIRED (SSL error), message=expired',
      'invocation',
      'debug:API error x-client-request-id=client-request (give this to the API team for server-log lookup)',
      'log-error',
      'provider',
      'environment',
      'event:tengu_api_error',
      'otel:api_error',
      'span',
      'teleport',
      'event:tengu_teleport_first_message_error',
      'mark-teleport',
    ])
    expect(events[0]).toMatchObject({
      name: 'tengu_api_error',
      metadata: {
        error: 'connection failed',
        gateway: 'litellm',
        invokingRequestId: 'parent-request',
      },
    })
  })

  test('preserves success duration, state, telemetry, span, and teleport order', () => {
    const order: string[] = []
    const events: Array<{ name: string; metadata: unknown }> = []
    const nowValues = [1_100, 1_200, 1_300]
    let nowIndex = 0
    const dependencies: LogApiSuccessDependencies = {
      getBaseUrl() {
        order.push('base-url')
        return undefined
      },
      detectGateway() {
        order.push('gateway')
        return 'helicone'
      },
      measureResponseContent() {
        order.push('measure')
        return {
          textContentLength: 5,
          toolUseContentLengths: { Read: 10 },
        }
      },
      nowMs() {
        order.push(`now:${nowIndex + 1}`)
        return nowValues[nowIndex++]!
      },
      addDurations(total, withoutRetries) {
        order.push(`durations:${total}:${withoutRetries}`)
      },
      getIsNonInteractiveSession() {
        order.push('non-interactive')
        return true
      },
      consumePostCompaction() {
        order.push('post-compaction')
        return true
      },
      hasPrintFlag() {
        order.push('print')
        return true
      },
      isTTY() {
        order.push('tty')
        return false
      },
      getLastCompletionTimestamp() {
        order.push('last-completion')
        return 1_000
      },
      consumeInvocation() {
        order.push('invocation')
        return undefined
      },
      getBuildAgeMinutes() {
        order.push('build-age')
        return 5
      },
      getProvider() {
        order.push('provider')
        return 'firstParty'
      },
      getFeatureMetadata() {
        order.push('feature')
        return { cacheDeletedInputTokens: 2 }
      },
      getEnvironmentMetadata() {
        order.push('environment')
        return {}
      },
      serialize(value) {
        order.push('serialize')
        return JSON.stringify(value)
      },
      recordEvent(name, metadata) {
        order.push(`event:${name}`)
        events.push({ name, metadata })
      },
      setLastCompletionTimestamp(timestamp) {
        order.push(`set-completion:${timestamp}`)
      },
      async recordOpenTelemetry(name) {
        order.push(`otel:${name}`)
      },
      isBetaTracingEnabled() {
        order.push('beta-tracing')
        return true
      },
      getTracingOutput(_messages, enabled) {
        order.push(`trace-output:${enabled}`)
        return { modelOutput: 'hello', hasToolCall: true }
      },
      endSpan() {
        order.push('span')
      },
      getTeleportInfo() {
        order.push('teleport')
        return {
          isTeleported: true,
          hasLoggedFirstMessage: false,
          sessionId: 'session-1',
        }
      },
      markFirstTeleportMessageLogged() {
        order.push('mark-teleport')
      },
    }

    logApiSuccessAndDuration(dependencies, {
      model: 'claude',
      preNormalizedModel: 'claude',
      start: 1_000,
      startIncludingRetries: 900,
      ttftMs: 25,
      usage: { input_tokens: 10, output_tokens: 20 },
      attempt: 2,
      messageCount: 3,
      messageTokens: 100,
      requestId: 'request-1',
      stopReason: 'end_turn',
      didFallBackToNonStreaming: false,
      querySource: 'repl_main_thread',
      costUSD: 0.01,
      newMessages: [],
      llmSpan: {},
      fastMode: true,
    })

    expect(order).toEqual([
      'base-url',
      'gateway',
      'measure',
      'now:1',
      'now:2',
      'durations:300:100',
      'non-interactive',
      'post-compaction',
      'print',
      'now:3',
      'last-completion',
      'invocation',
      'build-age',
      'provider',
      'tty',
      'serialize',
      'feature',
      'environment',
      'event:tengu_api_success',
      'set-completion:1300',
      'otel:api_request',
      'beta-tracing',
      'trace-output:true',
      'span',
      'teleport',
      'event:tengu_teleport_first_message_success',
      'mark-teleport',
    ])
    expect(events[0]).toMatchObject({
      name: 'tengu_api_success',
      metadata: {
        durationMs: 100,
        durationMsIncludingRetries: 300,
        timeSinceLastApiCallMs: 300,
        gateway: 'helicone',
        cacheDeletedInputTokens: 2,
      },
    })
  })
})
