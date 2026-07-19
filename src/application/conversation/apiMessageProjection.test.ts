import { describe, expect, test } from 'bun:test'
import {
  runApiMessageProjection,
  type ApiMessageProjectionHandlers,
} from './apiMessageProjection.js'

type PreparedMessage = {
  type: 'system' | 'user' | 'assistant' | 'attachment' | 'unsupported'
  id: string
  apiId?: string
  skip?: boolean
  toolResult?: boolean
  attachments?: string[]
}

type ApiMessage =
  | {
      type: 'user'
      id: string
      parts: string[]
      toolResult?: boolean
    }
  | {
      type: 'assistant'
      id: string
      apiId?: string
      parts: string[]
    }

function createHandlers(preparedMessages: PreparedMessage[]): {
  calls: string[]
  handlers: ApiMessageProjectionHandlers<
    PreparedMessage,
    readonly string[],
    PreparedMessage,
    { marker: string },
    ApiMessage
  >
} {
  const calls: string[] = []
  return {
    calls,
    handlers: {
      prepareMessages(messages, tools) {
        calls.push(`prepare:${messages.length}:${tools.join(',')}`)
        return {
          messages: preparedMessages,
          context: { marker: 'context' },
        }
      },
      projectSystemMessage(message, context) {
        calls.push(`system:${message.id}:${context.marker}`)
        return { type: 'user', id: message.id, parts: [message.id] }
      },
      projectUserMessage(message, context) {
        calls.push(`user:${message.id}:${context.marker}`)
        return message.skip
          ? null
          : {
              type: 'user',
              id: message.id,
              parts: [message.id],
              toolResult: message.toolResult,
            }
      },
      projectAssistantMessage(message, context, tools) {
        calls.push(
          `assistant:${message.id}:${context.marker}:${tools.join(',')}`,
        )
        return {
          type: 'assistant',
          id: message.id,
          apiId: message.apiId,
          parts: [message.id],
        }
      },
      projectAttachmentMessage(message, context) {
        calls.push(`attachment:${message.id}:${context.marker}`)
        return (message.attachments ?? []).map(id => ({
          type: 'user' as const,
          id,
          parts: [id],
        }))
      },
      mergeUserMessages(first, second) {
        calls.push(`merge-user:${first.id}:${second.id}`)
        return {
          ...first,
          id: `${first.id}+${second.id}`,
          parts: [...first.parts, ...second.parts],
        }
      },
      mergeUserMessagesAndToolResults(first, second) {
        calls.push(`merge-attachment:${first.id}:${second.id}`)
        return {
          ...first,
          id: `${first.id}+${second.id}`,
          parts: [...first.parts, ...second.parts],
        }
      },
      isToolResultMessage(message) {
        return message.type === 'user' && message.toolResult === true
      },
      getAssistantMessageId(message) {
        return message.apiId
      },
      mergeAssistantMessages(first, second) {
        calls.push(`merge-assistant:${first.id}:${second.id}`)
        return {
          ...first,
          id: `${first.id}+${second.id}`,
          parts: [...first.parts, ...second.parts],
        }
      },
    },
  }
}

describe('API message projection application flow', () => {
  test('prepares input once and merges consecutive system and user turns', () => {
    const prepared = [
      { type: 'system' as const, id: 'system' },
      { type: 'user' as const, id: 'user' },
      { type: 'assistant' as const, id: 'assistant', apiId: 'a-1' },
    ]
    const { calls, handlers } = createHandlers(prepared)

    expect(runApiMessageProjection(prepared, ['Read'], handlers)).toEqual([
      {
        type: 'user',
        id: 'system+user',
        parts: ['system', 'user'],
      },
      {
        type: 'assistant',
        id: 'assistant',
        apiId: 'a-1',
        parts: ['assistant'],
      },
    ])
    expect(calls).toEqual([
      'prepare:3:Read',
      'system:system:context',
      'user:user:context',
      'merge-user:system:user',
      'assistant:assistant:context:Read',
    ])
  })

  test('skips user projections that have no surviving API content', () => {
    const prepared = [
      { type: 'user' as const, id: 'removed', skip: true },
      { type: 'user' as const, id: 'kept' },
    ]
    const { handlers } = createHandlers(prepared)

    expect(runApiMessageProjection(prepared, [], handlers)).toEqual([
      { type: 'user', id: 'kept', parts: ['kept'], toolResult: undefined },
    ])
  })

  test('merges same-ID assistants across tool results and other assistants', () => {
    const prepared = [
      { type: 'assistant' as const, id: 'first', apiId: 'shared' },
      { type: 'user' as const, id: 'tool-result', toolResult: true },
      { type: 'assistant' as const, id: 'other', apiId: 'other' },
      { type: 'assistant' as const, id: 'second', apiId: 'shared' },
    ]
    const { calls, handlers } = createHandlers(prepared)

    expect(runApiMessageProjection(prepared, [], handlers)).toEqual([
      {
        type: 'assistant',
        id: 'first+second',
        apiId: 'shared',
        parts: ['first', 'second'],
      },
      {
        type: 'user',
        id: 'tool-result',
        parts: ['tool-result'],
        toolResult: true,
      },
      {
        type: 'assistant',
        id: 'other',
        apiId: 'other',
        parts: ['other'],
      },
    ])
    expect(calls).toContain('merge-assistant:first:second')
  })

  test('stops assistant merging at an ordinary user boundary', () => {
    const prepared = [
      { type: 'assistant' as const, id: 'first', apiId: 'shared' },
      { type: 'user' as const, id: 'boundary' },
      { type: 'assistant' as const, id: 'second', apiId: 'shared' },
    ]
    const { calls, handlers } = createHandlers(prepared)

    const result = runApiMessageProjection(prepared, [], handlers)

    expect(result.filter(message => message.type === 'assistant')).toHaveLength(
      2,
    )
    expect(calls.some(call => call.startsWith('merge-assistant'))).toBe(false)
  })

  test('folds attachment messages into an adjacent user with its own merge rule', () => {
    const prepared = [
      { type: 'user' as const, id: 'prompt' },
      {
        type: 'attachment' as const,
        id: 'attachment',
        attachments: ['first', 'second'],
      },
    ]
    const { calls, handlers } = createHandlers(prepared)

    expect(runApiMessageProjection(prepared, [], handlers)).toEqual([
      {
        type: 'user',
        id: 'prompt+first+second',
        parts: ['prompt', 'first', 'second'],
        toolResult: undefined,
      },
    ])
    expect(calls).toContain('merge-attachment:prompt:first')
    expect(calls).toContain('merge-attachment:prompt+first:second')
  })

  test('emits standalone attachments and ignores unsupported prepared types', () => {
    const prepared = [
      { type: 'unsupported' as const, id: 'ignored' },
      {
        type: 'attachment' as const,
        id: 'attachment',
        attachments: ['context'],
      },
    ]
    const { handlers } = createHandlers(prepared)

    expect(runApiMessageProjection(prepared, [], handlers)).toEqual([
      { type: 'user', id: 'context', parts: ['context'] },
    ])
  })
})
