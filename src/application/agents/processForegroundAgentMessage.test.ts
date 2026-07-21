import { describe, expect, test } from 'bun:test'
import type { Message } from '../../types/message.js'
import {
  processForegroundAgentMessage,
  type ForegroundAgentProgressEvent,
  type ProcessForegroundAgentMessageDependencies,
} from './processForegroundAgentMessage.js'

type Tracker = { updates: number }
type Tools = { name: string }[]

function assistant(content: Array<Record<string, unknown>>): Message {
  return {
    type: 'assistant',
    uuid: '12345678-1234-1234-1234-123456789012',
    message: {
      content,
      usage: { input_tokens: 2, output_tokens: 3 },
    },
  } as unknown as Message
}

function dependencies(
  events: string[],
  progress: ForegroundAgentProgressEvent[],
): ProcessForegroundAgentMessageDependencies<
  Tracker,
  Tools,
  ForegroundAgentProgressEvent
> {
  return {
    updateProgressFromMessage: tracker => {
      tracker.updates += 1
      events.push('update')
    },
    getProgressUpdate: tracker => ({
      tokenCount: tracker.updates,
      toolUseCount: tracker.updates,
    }),
    updateTaskProgress: (_taskId, value) =>
      events.push(`task:${value.toolUseCount}`),
    getLastToolUseName: message =>
      message.type === 'assistant' ? 'Read' : undefined,
    emitTaskProgress: () => events.push('task-progress'),
    getAssistantContentLength: () => 4,
    setResponseLength: update => {
      update(10)
      events.push('response-length')
    },
    onProgress: event => progress.push(event),
  }
}

describe('foreground Agent message application flow', () => {
  test('projects assistant tool content, progress, and token updates', () => {
    const events: string[] = []
    const progress: ForegroundAgentProgressEvent[] = []
    const messages: Message[] = []
    const tracker = { updates: 0 }

    processForegroundAgentMessage({
      message: assistant([
        { type: 'text', text: 'working' },
        { type: 'tool_use', name: 'Read' },
        { type: 'tool_result', tool_use_id: 'tool-1' },
      ]),
      agentMessages: messages,
      tracker,
      activityResolver: undefined,
      tools: [{ name: 'Read' }],
      taskId: 'agent-1',
      toolUseId: 'tool-use-1',
      description: 'Inspect repository',
      startTime: 100,
      assistantMessageId: 'assistant-1',
      sdkProgressEnabled: true,
      dependencies: dependencies(events, progress),
    })

    expect(messages).toHaveLength(1)
    expect(events).toEqual([
      'update',
      'task-progress',
      'task:1',
      'response-length',
    ])
    expect(progress).toHaveLength(2)
    expect(progress[0]?.data).toMatchObject({ type: 'agent_progress' })
  })

  test('forwards bash progress and skips ordinary progress messages', () => {
    const events: string[] = []
    const progress: ForegroundAgentProgressEvent[] = []
    const messages: Message[] = []
    const tracker = { updates: 0 }
    const base = {
      agentMessages: messages,
      tracker,
      activityResolver: undefined,
      tools: [] as Tools,
      description: 'Inspect repository',
      startTime: 100,
      assistantMessageId: 'assistant-1',
      sdkProgressEnabled: false,
      dependencies: dependencies(events, progress),
    }

    processForegroundAgentMessage({
      ...base,
      message: {
        type: 'progress',
        data: { type: 'bash_progress', command: 'ls' },
      } as unknown as Message,
    })
    processForegroundAgentMessage({
      ...base,
      message: { type: 'system', subtype: 'info' } as Message,
    })

    expect(messages).toHaveLength(2)
    expect(progress).toHaveLength(1)
    expect(progress[0]?.data).toMatchObject({ type: 'bash_progress' })
    expect(events).toEqual(['update', 'update'])
  })
})
