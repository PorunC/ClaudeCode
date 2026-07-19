import { describe, expect, test } from 'bun:test'
import type {
  AssistantMessage,
  UserMessage,
} from '../../types/message.js'
import {
  appendMessageTagToUserMessage,
  contentHasToolReference,
  relocateToolReferenceSiblings,
  sanitizeErrorToolResultContent,
  stripUnavailableToolReferencesFromUserMessage,
  type ToolReferenceFilteringDependencies,
} from './apiMessageTransforms.js'

function asUserMessage(value: unknown): UserMessage {
  return value as UserMessage
}

function asAssistantMessage(value: unknown): AssistantMessage {
  return value as AssistantMessage
}

const silentDependencies: ToolReferenceFilteringDependencies = {
  normalizeToolName: name => name,
  reportUnavailableToolReference: () => {},
}

describe('API message transforms', () => {
  test('filters unavailable normalized tool references and reports each removal', () => {
    const reported: string[] = []
    const dependencies: ToolReferenceFilteringDependencies = {
      normalizeToolName: name => (name === 'OldRead' ? 'Read' : name),
      reportUnavailableToolReference: name => reported.push(name),
    }
    const message = asUserMessage({
      type: 'user',
      message: {
        content: [
          {
            type: 'tool_result',
            tool_use_id: 'tool-1',
            content: [
              { type: 'tool_reference', tool_name: 'OldRead' },
              { type: 'tool_reference', tool_name: 'Missing' },
              { type: 'text', text: 'visible' },
            ],
          },
        ],
      },
    })

    const filtered = stripUnavailableToolReferencesFromUserMessage(
      dependencies,
      message,
      new Set(['Read']),
    )

    expect(filtered).not.toBe(message)
    expect(filtered.message.content).toEqual([
      {
        type: 'tool_result',
        tool_use_id: 'tool-1',
        content: [
          { type: 'tool_reference', tool_name: 'OldRead' },
          { type: 'text', text: 'visible' },
        ],
      },
    ])
    expect(reported).toEqual(['Missing'])
  })

  test('uses the established placeholder and preserves unchanged identities', () => {
    const message = asUserMessage({
      type: 'user',
      message: {
        content: [
          {
            type: 'tool_result',
            tool_use_id: 'tool-1',
            content: [{ type: 'tool_reference', tool_name: 'Missing' }],
          },
        ],
      },
    })
    const filtered = stripUnavailableToolReferencesFromUserMessage(
      silentDependencies,
      message,
      new Set(),
    )

    expect(filtered.message.content).toEqual([
      {
        type: 'tool_result',
        tool_use_id: 'tool-1',
        content: [
          {
            type: 'text',
            text: '[Tool references removed - tools no longer available]',
          },
        ],
      },
    ])

    const unchanged = asUserMessage({
      type: 'user',
      message: { content: [{ type: 'text', text: 'plain' }] },
    })
    expect(
      stripUnavailableToolReferencesFromUserMessage(
        silentDependencies,
        unchanged,
        new Set(),
      ),
    ).toBe(unchanged)

    const unnamedReference = asUserMessage({
      type: 'user',
      message: {
        content: [
          {
            type: 'tool_result',
            tool_use_id: 'tool-2',
            content: [{ type: 'tool_reference' }],
          },
        ],
      },
    })
    expect(
      stripUnavailableToolReferencesFromUserMessage(
        silentDependencies,
        unnamedReference,
        new Set(),
      ),
    ).toBe(unnamedReference)
  })

  test('appends message IDs to strings and only the final text block', () => {
    const stringMessage = asUserMessage({
      type: 'user',
      uuid: '12345678-90ab-cdef-1234-567890abcdef',
      message: { content: 'prompt' },
    })
    expect(appendMessageTagToUserMessage(stringMessage).message.content).toBe(
      'prompt\n[id:zx2tc4]',
    )

    const blockMessage = asUserMessage({
      type: 'user',
      uuid: '12345678-90ab-cdef-1234-567890abcdef',
      message: {
        content: [
          { type: 'text', text: 'first' },
          { type: 'text', text: 'last' },
          { type: 'image', source: { type: 'base64', data: 'x' } },
        ],
      },
    })
    expect(appendMessageTagToUserMessage(blockMessage).message.content).toEqual([
      { type: 'text', text: 'first' },
      { type: 'text', text: 'last\n[id:zx2tc4]' },
      { type: 'image', source: { type: 'base64', data: 'x' } },
    ])
  })

  test('does not tag meta messages or content without text', () => {
    const meta = asUserMessage({
      type: 'user',
      isMeta: true,
      uuid: '12345678-90ab-cdef-1234-567890abcdef',
      message: { content: 'prompt' },
    })
    const noText = asUserMessage({
      type: 'user',
      uuid: '12345678-90ab-cdef-1234-567890abcdef',
      message: {
        content: [{ type: 'tool_result', tool_use_id: 'tool-1' }],
      },
    })

    expect(appendMessageTagToUserMessage(meta)).toBe(meta)
    expect(appendMessageTagToUserMessage(noText)).toBe(noText)
  })

  test('detects only nested tool references', () => {
    expect(
      contentHasToolReference([
        {
          type: 'tool_result',
          tool_use_id: 'tool-1',
          content: [{ type: 'tool_reference', tool_name: 'Read' }],
        },
      ]),
    ).toBe(true)
    expect(
      contentHasToolReference([
        { type: 'text', text: 'tool_reference' },
        { type: 'tool_result', tool_use_id: 'tool-1', content: 'plain' },
      ]),
    ).toBe(false)
  })

  test('sanitizes error tool results and preserves unchanged messages', () => {
    const assistant = asAssistantMessage({
      type: 'assistant',
      message: { content: [{ type: 'text', text: 'answer' }] },
    })
    const user = asUserMessage({
      type: 'user',
      message: {
        content: [
          {
            type: 'tool_result',
            tool_use_id: 'tool-1',
            is_error: true,
            content: [
              { type: 'text', text: 'first' },
              { type: 'image', source: { type: 'base64', data: 'x' } },
              { type: 'text', text: 'second' },
            ],
          },
        ],
      },
    })

    const sanitized = sanitizeErrorToolResultContent([assistant, user])

    expect(sanitized[0]).toBe(assistant)
    expect(sanitized[1]).not.toBe(user)
    expect((sanitized[1] as UserMessage).message.content).toEqual([
      {
        type: 'tool_result',
        tool_use_id: 'tool-1',
        is_error: true,
        content: [{ type: 'text', text: 'first\n\nsecond' }],
      },
    ])

    const textOnly = asUserMessage({
      type: 'user',
      message: {
        content: [
          {
            type: 'tool_result',
            tool_use_id: 'tool-2',
            is_error: true,
            content: [{ type: 'text', text: 'kept' }],
          },
        ],
      },
    })
    expect(sanitizeErrorToolResultContent([textOnly])[0]).toBe(textOnly)

    const imageOnly = asUserMessage({
      type: 'user',
      message: {
        content: [
          {
            type: 'tool_result',
            tool_use_id: 'tool-3',
            is_error: true,
            content: [
              { type: 'image', source: { type: 'base64', data: 'x' } },
            ],
          },
        ],
      },
    })
    expect(
      (sanitizeErrorToolResultContent([imageOnly])[0] as UserMessage).message
        .content,
    ).toEqual([
      {
        type: 'tool_result',
        tool_use_id: 'tool-3',
        is_error: true,
        content: [],
      },
    ])
  })

  test('moves text siblings to the next eligible tool-result message', () => {
    const source = asUserMessage({
      type: 'user',
      message: {
        content: [
          {
            type: 'tool_result',
            tool_use_id: 'tool-1',
            content: [{ type: 'tool_reference', tool_name: 'Read' }],
          },
          { type: 'text', text: 'move me' },
        ],
      },
    })
    const ineligible = asUserMessage({
      type: 'user',
      message: {
        content: [
          {
            type: 'tool_result',
            tool_use_id: 'tool-2',
            content: [{ type: 'tool_reference', tool_name: 'Grep' }],
          },
        ],
      },
    })
    const target = asUserMessage({
      type: 'user',
      message: {
        content: [
          { type: 'tool_result', tool_use_id: 'tool-3', content: 'done' },
          { type: 'text', text: 'existing' },
        ],
      },
    })

    const relocated = relocateToolReferenceSiblings([
      source,
      ineligible,
      target,
    ])

    expect(relocated[0]).not.toBe(source)
    expect(relocated[1]).toBe(ineligible)
    expect(relocated[2]).not.toBe(target)
    expect((relocated[0] as UserMessage).message.content).toEqual([
      {
        type: 'tool_result',
        tool_use_id: 'tool-1',
        content: [{ type: 'tool_reference', tool_name: 'Read' }],
      },
    ])
    expect((relocated[2] as UserMessage).message.content).toEqual([
      { type: 'tool_result', tool_use_id: 'tool-3', content: 'done' },
      { type: 'text', text: 'existing' },
      { type: 'text', text: 'move me' },
    ])
  })

  test('leaves source identities intact when no relocation target exists', () => {
    const source = asUserMessage({
      type: 'user',
      message: {
        content: [
          {
            type: 'tool_result',
            tool_use_id: 'tool-1',
            content: [{ type: 'tool_reference', tool_name: 'Read' }],
          },
          { type: 'text', text: 'stay here' },
        ],
      },
    })
    const input = [source]
    const relocated = relocateToolReferenceSiblings(input)

    expect(relocated).not.toBe(input)
    expect(relocated[0]).toBe(source)
  })
})
