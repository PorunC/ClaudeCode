import { describe, expect, test } from 'bun:test'
import type { ContentBlockParam } from '@anthropic-ai/sdk/resources/index.mjs'
import type {
  AssistantMessage,
  UserMessage,
} from '../../types/message.js'
import {
  mergeAdjacentUserMessages,
  mergeAssistantMessages,
  mergeUserContentBlocks,
  mergeUserMessages,
  mergeUserMessagesAndToolResults,
  type MessageMergingRuntime,
} from './messageMerging.js'

function runtime(
  historySnip = false,
  systemReminderSmooshing = false,
): MessageMergingRuntime {
  return {
    isHistorySnipEnabled: () => historySnip,
    isSystemReminderSmooshingEnabled: () => systemReminderSmooshing,
  }
}

function user(
  uuid: string,
  content: string | ContentBlockParam[],
  isMeta?: true,
): UserMessage {
  return {
    type: 'user',
    uuid,
    isMeta,
    message: { role: 'user', content },
  } as UserMessage
}

function assistant(
  uuid: string,
  content: ContentBlockParam[],
): AssistantMessage {
  return {
    type: 'assistant',
    uuid,
    message: { id: uuid, content },
  } as AssistantMessage
}

describe('message merging infrastructure', () => {
  test('concatenates assistant content while preserving the first envelope', () => {
    expect(
      mergeAssistantMessages(
        assistant('first', [{ type: 'text', text: 'one' }]),
        assistant('second', [{ type: 'text', text: 'two' }]),
      ),
    ).toEqual(
      assistant('first', [
        { type: 'text', text: 'one' },
        { type: 'text', text: 'two' },
      ]),
    )
  })

  test('preserves legacy user metadata while inserting a text seam', () => {
    const result = mergeUserMessages(
      runtime(false),
      user('meta', 'first', true),
      user('human', 'second'),
    )

    expect(result.uuid).toBe('human')
    expect(result.isMeta).toBe(true)
    expect(result.message.content).toEqual([
      { type: 'text', text: 'first\n' },
      { type: 'text', text: 'second' },
    ])
  })

  test('applies snip metadata semantics only when its runtime is enabled', () => {
    const mixed = mergeUserMessages(
      runtime(true),
      user('meta', 'first', true),
      user('human', 'second'),
    )
    const allMeta = mergeUserMessages(
      runtime(true),
      user('first', 'one', true),
      user('second', 'two', true),
    )

    expect(mixed.uuid).toBe('human')
    expect(mixed.isMeta).toBeUndefined()
    expect(allMeta.uuid).toBe('second')
    expect(allMeta.isMeta).toBe(true)
  })

  test('keeps legacy text smooshing when the universal rollout is disabled', () => {
    const result = mergeUserMessagesAndToolResults(
      runtime(false, false),
      user('result', [
        { type: 'tool_result', tool_use_id: 'tool', content: 'result' },
      ]),
      user('context', [{ type: 'text', text: 'context' }]),
    )

    expect(result.message.content).toEqual([
      {
        type: 'tool_result',
        tool_use_id: 'tool',
        content: 'result\n\ncontext',
      },
    ])
  })

  test('folds non-result blocks under the universal rollout', () => {
    const first: ContentBlockParam[] = [
      { type: 'tool_result', tool_use_id: 'tool', content: 'result' },
    ]
    const image = {
      type: 'image',
      source: { type: 'base64', media_type: 'image/png', data: 'image' },
    } as ContentBlockParam

    expect(mergeUserContentBlocks(runtime(false, false), first, [image])).toEqual([
      ...first,
      image,
    ])
    expect(mergeUserContentBlocks(runtime(false, true), first, [image])).toEqual([
      {
        type: 'tool_result',
        tool_use_id: 'tool',
        content: [
          { type: 'text', text: 'result' },
          image,
        ],
      },
    ])
  })

  test('merges only adjacent user runs', () => {
    const first = user('first', 'one')
    const second = user('second', 'two')
    const answer = assistant('answer', [{ type: 'text', text: 'reply' }])

    expect(
      mergeAdjacentUserMessages(runtime(false), [first, second, answer]),
    ).toEqual([
      mergeUserMessages(runtime(false), first, second),
      answer,
    ])
  })
})
