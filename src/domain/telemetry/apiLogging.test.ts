import { describe, expect, test } from 'bun:test'
import {
  buildApiErrorMetadata,
  buildApiQueryMetadata,
  buildApiSuccessMetadata,
  extractApiModelOutput,
  extractApiThinkingOutput,
  hasApiToolCall,
  measureApiResponseContent,
} from './apiLogging.js'

describe('API logging domain policy', () => {
  test('projects query metadata with established optional-field semantics', () => {
    expect(
      buildApiQueryMetadata({
        model: 'claude-sonnet',
        messagesLength: 4,
        temperature: 0.5,
        provider: 'firstParty',
        buildAgeMins: 12,
        betas: ['beta-a', 'beta-b'],
        permissionMode: 'default',
        querySource: 'repl_main_thread',
        queryTracking: { chainId: 'chain-1', depth: 2 },
        thinkingType: 'adaptive',
        effortValue: 'high',
        fastMode: true,
        previousRequestId: 'request-0',
        environment: {
          baseUrl: 'https://api.example.test',
          envModel: 'env-model',
        },
      }),
    ).toEqual({
      model: 'claude-sonnet',
      messagesLength: 4,
      temperature: 0.5,
      provider: 'firstParty',
      buildAgeMins: 12,
      betas: 'beta-a,beta-b',
      permissionMode: 'default',
      querySource: 'repl_main_thread',
      queryChainId: 'chain-1',
      queryDepth: 2,
      thinkingType: 'adaptive',
      effortValue: 'high',
      fastMode: true,
      previousRequestId: 'request-0',
      baseUrl: 'https://api.example.test',
      envModel: 'env-model',
    })

    expect(
      buildApiQueryMetadata({
        model: 'claude',
        messagesLength: 0,
        temperature: 1,
        provider: 'bedrock',
        betas: [],
        querySource: 'sdk',
        previousRequestId: '',
        environment: {},
      }),
    ).not.toHaveProperty('betas')
  })

  test('projects API error metadata without leaking absent optional fields', () => {
    expect(
      buildApiErrorMetadata({
        model: 'claude',
        errorMessage: 'failed',
        status: '500',
        errorType: 'server_error',
        messageCount: 3,
        messageTokens: 100,
        durationMs: 20,
        durationMsIncludingRetries: 40,
        attempt: 2,
        provider: 'firstParty',
        requestId: '',
        invocation: {
          invokingRequestId: 'parent-request',
          invocationKind: 'resume',
        },
        clientRequestId: 'client-request',
        didFallBackToNonStreaming: true,
        promptCategory: 'main',
        gateway: 'litellm',
        queryTracking: { chainId: 'chain-1', depth: 1 },
        querySource: 'repl_main_thread',
        fastMode: false,
        previousRequestId: 'request-0',
        environment: { envSmallFastModel: 'haiku' },
      }),
    ).toEqual({
      model: 'claude',
      error: 'failed',
      status: '500',
      errorType: 'server_error',
      messageCount: 3,
      messageTokens: 100,
      durationMs: 20,
      durationMsIncludingRetries: 40,
      attempt: 2,
      provider: 'firstParty',
      requestId: undefined,
      invokingRequestId: 'parent-request',
      invocationKind: 'resume',
      clientRequestId: 'client-request',
      didFallBackToNonStreaming: true,
      promptCategory: 'main',
      gateway: 'litellm',
      queryChainId: 'chain-1',
      queryDepth: 1,
      querySource: 'repl_main_thread',
      fastMode: false,
      previousRequestId: 'request-0',
      envSmallFastModel: 'haiku',
    })
  })

  test('measures text, thinking, connector, and sanitized tool inputs', () => {
    const serialized: unknown[] = []
    const metrics = measureApiResponseContent(
      [
        {
          message: {
            content: [
              { type: 'text', text: 'hello' },
              { type: 'connector_text', text: 'connector' },
              { type: 'thinking', thinking: 'think' },
              {
                type: 'tool_use',
                name: 'Read',
                input: { path: 'a' },
              },
              {
                type: 'mcp_tool_use',
                name: 'mcp__private__tool',
                input: { value: 1 },
              },
              {
                type: 'server_tool_use',
                name: 'Read',
                input: { path: 'bb' },
              },
            ],
          },
        },
      ],
      {
        isConnectorTextBlock: block =>
          block.type === 'connector_text',
        serialize(value) {
          serialized.push(value)
          return JSON.stringify(value)
        },
        sanitizeToolName: name =>
          name.startsWith('mcp__') ? 'mcp_tool' : name,
      },
    )

    expect(metrics).toEqual({
      textContentLength: 5,
      thinkingContentLength: 5,
      toolUseContentLengths: {
        Read:
          JSON.stringify({ path: 'a' }).length +
          JSON.stringify({ path: 'bb' }).length,
        mcp_tool: JSON.stringify({ value: 1 }).length,
      },
      connectorTextBlockCount: 1,
    })
    expect(serialized).toEqual([
      { path: 'a' },
      { value: 1 },
      { path: 'bb' },
    ])
    expect(
      measureApiResponseContent(undefined, {
        isConnectorTextBlock: () => false,
        serialize: JSON.stringify,
        sanitizeToolName: name => name,
      }),
    ).toEqual({})
  })

  test('projects complete success metadata and feature-owned fields', () => {
    expect(
      buildApiSuccessMetadata({
        model: 'resolved-model',
        preNormalizedModel: 'requested-model',
        betas: ['beta-a'],
        messageCount: 5,
        messageTokens: 200,
        usage: {
          input_tokens: 10,
          output_tokens: 20,
          cache_read_input_tokens: 30,
          cache_creation_input_tokens: 40,
        },
        durationMs: 100,
        durationMsIncludingRetries: 150,
        attempt: 2,
        ttftMs: 25,
        buildAgeMins: 7,
        provider: 'firstParty',
        requestId: 'request-1',
        invocation: {
          invokingRequestId: 'parent-request',
          invocationKind: 'spawn',
        },
        stopReason: 'end_turn',
        costUSD: 0.01,
        didFallBackToNonStreaming: false,
        isNonInteractiveSession: true,
        hasPrintFlag: true,
        isTTY: false,
        querySource: 'repl_main_thread',
        gateway: 'helicone',
        queryTracking: { chainId: 'chain-1', depth: 1 },
        permissionMode: 'default',
        globalCacheStrategy: 'system_prompt',
        contentMetrics: {
          textContentLength: 50,
          thinkingContentLength: 60,
          toolUseContentLengths: { Read: 70 },
          connectorTextBlockCount: 2,
        },
        toolUseContentLengthsJson: '{"Read":70}',
        fastMode: true,
        featureMetadata: { cacheDeletedInputTokens: 80 },
        previousRequestId: 'request-0',
        isPostCompaction: true,
        environment: { baseUrl: 'https://api.example.test' },
        timeSinceLastApiCallMs: 90,
      }),
    ).toEqual({
      model: 'resolved-model',
      preNormalizedModel: 'requested-model',
      betas: 'beta-a',
      messageCount: 5,
      messageTokens: 200,
      inputTokens: 10,
      outputTokens: 20,
      cachedInputTokens: 30,
      uncachedInputTokens: 40,
      durationMs: 100,
      durationMsIncludingRetries: 150,
      attempt: 2,
      ttftMs: 25,
      buildAgeMins: 7,
      provider: 'firstParty',
      requestId: 'request-1',
      invokingRequestId: 'parent-request',
      invocationKind: 'spawn',
      stop_reason: 'end_turn',
      costUSD: 0.01,
      didFallBackToNonStreaming: false,
      isNonInteractiveSession: true,
      print: true,
      isTTY: false,
      querySource: 'repl_main_thread',
      gateway: 'helicone',
      queryChainId: 'chain-1',
      queryDepth: 1,
      permissionMode: 'default',
      globalCacheStrategy: 'system_prompt',
      textContentLength: 50,
      thinkingContentLength: 60,
      toolUseContentLengths: '{"Read":70}',
      connectorTextBlockCount: 2,
      fastMode: true,
      cacheDeletedInputTokens: 80,
      previousRequestId: 'request-0',
      isPostCompaction: true,
      baseUrl: 'https://api.example.test',
      timeSinceLastApiCallMs: 90,
    })
  })

  test('extracts tracing output with internal thinking policy', () => {
    const messages = [
      {
        message: {
          content: [
            { type: 'text', text: 'first' },
            { type: 'thinking', thinking: 'secret' },
            { type: 'tool_use', name: 'Read', input: {} },
            { type: 'server_tool_use', name: 'WebSearch', input: {} },
          ],
        },
      },
      { message: { content: [{ type: 'text', text: 'second' }] } },
    ]

    expect(
      extractApiModelOutput(messages, true),
    ).toBe('first\nsecond')
    expect(extractApiThinkingOutput(messages)).toBe('secret')
    expect(hasApiToolCall(messages)).toBe(true)
    expect(extractApiModelOutput(messages, false)).toBeUndefined()
  })
})
