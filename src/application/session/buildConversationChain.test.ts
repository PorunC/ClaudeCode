import { expect, test } from 'bun:test'
import type { UUID } from 'crypto'
import type { TranscriptMessage } from '../../types/logs.js'
import { buildConversationChain } from './buildConversationChain.js'

test('conversation chain application flow publishes cycle diagnostics', () => {
  const first = {
    type: 'user',
    uuid: 'first',
    parentUuid: 'second',
    timestamp: '2026-01-01T00:00:00.000Z',
    message: { content: 'first' },
  } as TranscriptMessage
  const second = {
    type: 'assistant',
    uuid: 'second',
    parentUuid: 'first',
    timestamp: '2026-01-01T00:00:01.000Z',
    message: { id: 'msg-cycle', content: [] },
  } as TranscriptMessage
  const events: unknown[] = []

  const result = buildConversationChain(
    {
      reportParentCycle: messageUuid => events.push(['cycle', messageUuid]),
      trackParallelRecovery: count => events.push(['recovered', count]),
    },
    new Map<UUID, TranscriptMessage>([
      [first.uuid, first],
      [second.uuid, second],
    ]),
    second,
  )

  expect(result.map(message => message.uuid)).toEqual(['first', 'second'])
  expect(events).toEqual([['cycle', 'second']])
})

test('conversation chain application flow publishes parallel recovery counts', () => {
  const root = {
    type: 'user',
    uuid: 'root',
    parentUuid: null,
    timestamp: '2026-01-01T00:00:00.000Z',
    message: { content: 'root' },
  } as TranscriptMessage
  const firstAssistant = {
    type: 'assistant',
    uuid: 'assistant-1',
    parentUuid: 'root',
    timestamp: '2026-01-01T00:00:01.000Z',
    message: { id: 'msg-tools', content: [] },
  } as TranscriptMessage
  const siblingAssistant = {
    ...firstAssistant,
    uuid: 'assistant-2',
    parentUuid: 'assistant-1',
    timestamp: '2026-01-01T00:00:02.000Z',
  } as TranscriptMessage
  const firstResult = {
    type: 'user',
    uuid: 'result-1',
    parentUuid: 'assistant-1',
    timestamp: '2026-01-01T00:00:03.000Z',
    message: { content: [{ type: 'tool_result', tool_use_id: 'tool-1' }] },
  } as TranscriptMessage
  const siblingResult = {
    ...firstResult,
    uuid: 'result-2',
    parentUuid: 'assistant-2',
    timestamp: '2026-01-01T00:00:04.000Z',
  } as TranscriptMessage
  const messages = [
    root,
    firstAssistant,
    siblingAssistant,
    firstResult,
    siblingResult,
  ]
  const events: unknown[] = []

  buildConversationChain(
    {
      reportParentCycle: messageUuid => events.push(['cycle', messageUuid]),
      trackParallelRecovery: count => events.push(['recovered', count]),
    },
    new Map<UUID, TranscriptMessage>(
      messages.map(message => [message.uuid, message]),
    ),
    firstResult,
  )

  expect(events).toEqual([['recovered', 2]])
})
