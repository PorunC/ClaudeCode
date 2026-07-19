import { describe, expect, test } from 'bun:test'
import { aggregateMailboxMessages, type MailboxMessage } from './mailboxMessages.js'

const message = (
  from: string,
  text: string,
  timestamp: string,
  extra: Partial<MailboxMessage> = {},
): MailboxMessage => ({ from, text, timestamp, ...extra })

function parseIdle(text: string): { from: string } | null {
  return text.startsWith('idle:') ? { from: text.slice(5) } : null
}

describe('mailbox message domain rules', () => {
  test('deduplicates messages by sender, timestamp, and text prefix', () => {
    const result = aggregateMailboxMessages(
      [
        message('alice', 'same', 't1', { color: 'red' }),
        message('alice', 'same', 't1', { summary: 'duplicate' }),
        message('bob', 'same', 't1'),
      ],
      parseIdle,
    )

    expect(result).toEqual({
      messages: [
        {
          from: 'alice',
          text: 'same',
          timestamp: 't1',
          color: 'red',
          summary: undefined,
        },
        {
          from: 'bob',
          text: 'same',
          timestamp: 't1',
          color: undefined,
          summary: undefined,
        },
      ],
      collapsedIdleNotifications: 0,
    })
  })

  test('keeps only the latest idle notification per sender', () => {
    const result = aggregateMailboxMessages(
      [
        message('alice', 'idle:alice', '1'),
        message('bob', 'work', '2'),
        message('alice', 'idle:alice', '3'),
        message('alice', 'idle:alice', '4'),
      ],
      parseIdle,
    )

    expect(result.messages).toEqual([
      {
        from: 'bob',
        text: 'work',
        timestamp: '2',
        color: undefined,
        summary: undefined,
      },
      {
        from: 'alice',
        text: 'idle:alice',
        timestamp: '4',
        color: undefined,
        summary: undefined,
      },
    ])
    expect(result.collapsedIdleNotifications).toBe(2)
  })

  test('does not parse or collapse ordinary messages', () => {
    let parses = 0
    const result = aggregateMailboxMessages(
      [message('alice', 'hello', '1')],
      text => {
        parses++
        return parseIdle(text)
      },
    )

    expect(result.collapsedIdleNotifications).toBe(0)
    expect(parses).toBe(1)
  })
})
