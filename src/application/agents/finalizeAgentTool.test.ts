import { describe, expect, test } from 'bun:test'
import {
  countAgentToolUses,
  finalizeAgentTool,
  type AgentCompletionTelemetry,
} from './finalizeAgentTool.js'
import type { Message } from '../../types/message.js'

function assistant(
  content: Array<{ type: string; text?: string }>,
  overrides: Record<string, unknown> = {},
): Message {
  return {
    type: 'assistant',
    message: {
      id: 'assistant-1',
      model: 'sonnet',
      content,
      usage: {
        input_tokens: 10,
        output_tokens: 5,
        cache_creation_input_tokens: 2,
        cache_read_input_tokens: 3,
      },
      ...overrides,
    },
    requestId: 'request-1',
  } as unknown as Message
}

function dependencies(events: AgentCompletionTelemetry[]) {
  return {
    now: () => 125,
    recordCompletion: (event: AgentCompletionTelemetry) => events.push(event),
    recordCacheEviction: (requestId: string) =>
      events.push({
        agentType: 'cache-eviction',
        model: requestId,
        promptCharCount: 0,
        responseCharCount: 0,
        assistantMessageCount: 0,
        totalToolUses: 0,
        durationMs: 0,
        totalTokens: 0,
        isBuiltInAgent: false,
        isAsync: false,
      }),
  }
}

const metadata = {
  prompt: 'Inspect the repository',
  resolvedAgentModel: 'sonnet',
  isBuiltInAgent: false,
  startTime: 100,
  agentType: 'researcher',
  isAsync: false,
}

describe('Agent completion application flow', () => {
  test('counts tools, keeps text content, and records completion ports', () => {
    const messages = [
      assistant([
        { type: 'text', text: 'first' },
        { type: 'tool_use' },
      ]),
      assistant([
        { type: 'tool_use' },
        { type: 'text', text: 'final' },
      ]),
    ]
    const events: AgentCompletionTelemetry[] = []

    const result = finalizeAgentTool(
      dependencies(events),
      messages,
      'agent-1',
      metadata,
    )

    expect(result).toMatchObject({
      agentId: 'agent-1',
      agentType: 'researcher',
      content: [{ type: 'text', text: 'final' }],
      totalToolUseCount: 2,
      totalDurationMs: 25,
      totalTokens: 20,
    })
    expect(events).toHaveLength(2)
    expect(events[0]).toMatchObject({
      agentType: 'researcher',
      model: 'sonnet',
      promptCharCount: 22,
      responseCharCount: 1,
      totalToolUses: 2,
      durationMs: 25,
      totalTokens: 20,
      isAsync: false,
    })
    expect(events[1]?.model).toBe('request-1')
    expect(countAgentToolUses(messages)).toBe(2)
  })

  test('falls back to earlier text when the final assistant turn has only tools', () => {
    const messages = [
      assistant([{ type: 'text', text: 'usable' }]),
      assistant([{ type: 'tool_use' }]),
    ]

    const result = finalizeAgentTool(
      dependencies([]),
      messages,
      'agent-1',
      metadata,
    )

    expect(result.content).toEqual([{ type: 'text', text: 'usable' }])
  })

  test('rejects transcripts without an assistant message', () => {
    expect(() =>
      finalizeAgentTool(
        dependencies([]),
        [{ type: 'user', message: { content: 'prompt' } } as Message],
        'agent-1',
        metadata,
      ),
    ).toThrow('No assistant messages found')
  })
})
