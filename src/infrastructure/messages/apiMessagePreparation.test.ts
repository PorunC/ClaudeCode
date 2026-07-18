import { describe, expect, test } from 'bun:test'
import type {
  AssistantMessage,
  Message,
  UserMessage,
} from '../../types/message.js'
import {
  reorderAttachmentsForAPI,
  stripCallerFieldFromAssistantMessage,
  stripToolReferenceBlocksFromUserMessage,
} from './apiMessagePreparation.js'

function asMessage(value: unknown): Message {
  return value as Message
}

function asUserMessage(value: unknown): UserMessage {
  return value as UserMessage
}

function asAssistantMessage(value: unknown): AssistantMessage {
  return value as AssistantMessage
}

describe('API message preparation infrastructure', () => {
  test('bubbles attachments until an assistant or tool result boundary', () => {
    const assistant = asMessage({
      type: 'assistant',
      uuid: 'assistant',
      message: { content: [{ type: 'text', text: 'answer' }] },
    })
    const firstAttachment = asMessage({ type: 'attachment', uuid: 'first' })
    const secondAttachment = asMessage({ type: 'attachment', uuid: 'second' })
    const user = asMessage({
      type: 'user',
      uuid: 'user',
      message: { content: 'follow-up' },
    })
    const input = [assistant, firstAttachment, secondAttachment, user]

    const reordered = reorderAttachmentsForAPI(input)

    expect(reordered).toEqual([
      assistant,
      firstAttachment,
      secondAttachment,
      user,
    ])
    expect(input).toEqual([assistant, firstAttachment, secondAttachment, user])

    const toolResult = asMessage({
      type: 'user',
      uuid: 'tool-result',
      message: {
        content: [{ type: 'tool_result', tool_use_id: 'tool-1' }],
      },
    })
    expect(reorderAttachmentsForAPI([toolResult, firstAttachment, user])).toEqual(
      [toolResult, firstAttachment, user],
    )
  })

  test('moves otherwise unbounded attachments to the start', () => {
    const user = asMessage({
      type: 'user',
      uuid: 'user',
      message: { content: 'prompt' },
    })
    const attachment = asMessage({ type: 'attachment', uuid: 'attachment' })
    const system = asMessage({ type: 'system', uuid: 'system' })

    expect(reorderAttachmentsForAPI([user, attachment, system])).toEqual([
      attachment,
      user,
      system,
    ])
  })

  test('strips tool references while preserving ordinary result content', () => {
    const message = asUserMessage({
      type: 'user',
      message: {
        content: [
          {
            type: 'tool_result',
            tool_use_id: 'tool-1',
            content: [
              { type: 'tool_reference', tool_name: 'mcp__server__tool' },
              { type: 'text', text: 'visible result' },
            ],
          },
        ],
      },
    })

    const stripped = stripToolReferenceBlocksFromUserMessage(message)

    expect(stripped).not.toBe(message)
    expect(stripped.message.content).toEqual([
      {
        type: 'tool_result',
        tool_use_id: 'tool-1',
        content: [{ type: 'text', text: 'visible result' }],
      },
    ])
    expect(
      (message.message.content as Array<{ content: unknown }>)[0]!.content,
    ).toHaveLength(2)
  })

  test('uses the established placeholder when all result content is removed', () => {
    const message = asUserMessage({
      type: 'user',
      message: {
        content: [
          {
            type: 'tool_result',
            tool_use_id: 'tool-1',
            content: [{ type: 'tool_reference', tool_name: 'Read' }],
          },
        ],
      },
    })

    expect(
      stripToolReferenceBlocksFromUserMessage(message).message.content,
    ).toEqual([
      {
        type: 'tool_result',
        tool_use_id: 'tool-1',
        content: [
          {
            type: 'text',
            text: '[Tool references removed - tool search not enabled]',
          },
        ],
      },
    ])
  })

  test('projects tool uses to standard fields when caller metadata exists', () => {
    const message = asAssistantMessage({
      type: 'assistant',
      message: {
        content: [
          {
            type: 'tool_use',
            id: 'tool-1',
            name: 'Read',
            input: { file_path: '/tmp/a' },
            caller: { type: 'tool' },
            extra: 'removed',
          },
          {
            type: 'tool_use',
            id: 'tool-2',
            name: 'Grep',
            input: { pattern: 'x' },
            extra: 'also removed',
          },
          { type: 'text', text: 'unchanged' },
        ],
      },
    })

    expect(stripCallerFieldFromAssistantMessage(message).message.content).toEqual(
      [
        {
          type: 'tool_use',
          id: 'tool-1',
          name: 'Read',
          input: { file_path: '/tmp/a' },
        },
        {
          type: 'tool_use',
          id: 'tool-2',
          name: 'Grep',
          input: { pattern: 'x' },
        },
        { type: 'text', text: 'unchanged' },
      ],
    )
  })

  test('preserves unchanged messages and legacy facade identities', async () => {
    const user = asUserMessage({
      type: 'user',
      message: { content: [{ type: 'text', text: 'plain' }] },
    })
    const assistant = asAssistantMessage({
      type: 'assistant',
      message: {
        content: [
          { type: 'tool_use', id: 'tool-1', name: 'Read', input: {} },
        ],
      },
    })

    expect(stripToolReferenceBlocksFromUserMessage(user)).toBe(user)
    expect(stripCallerFieldFromAssistantMessage(assistant)).toBe(assistant)

    const legacy = await import('../../utils/messages.js')
    expect(legacy.reorderAttachmentsForAPI).toBe(reorderAttachmentsForAPI)
    expect(legacy.stripCallerFieldFromAssistantMessage).toBe(
      stripCallerFieldFromAssistantMessage,
    )
    expect(legacy.stripToolReferenceBlocksFromUserMessage).toBe(
      stripToolReferenceBlocksFromUserMessage,
    )
  })
})
