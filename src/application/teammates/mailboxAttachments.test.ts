import { describe, expect, test } from 'bun:test'
import type { MailboxMessage } from '../../domain/teammates/mailboxMessages.js'
import {
  getTeammateMailboxAttachments,
  type MailboxInboxMessage,
  type TeammateMailboxAttachmentDependencies,
  type TeammateMailboxAttachmentInput,
} from './mailboxAttachments.js'

const message = (
  from: string,
  text: string,
  timestamp: string,
): MailboxMessage => ({ from, text, timestamp })

function input(
  overrides: Partial<TeammateMailboxAttachmentInput> = {},
): TeammateMailboxAttachmentInput {
  return {
    enabled: true,
    envAgentName: 'worker',
    teamName: 'team-a',
    teamLead: false,
    inProcessTeammate: false,
    pendingInboxMessages: [],
    ...overrides,
  }
}

function dependencies(
  overrides: Partial<TeammateMailboxAttachmentDependencies> = {},
): TeammateMailboxAttachmentDependencies {
  return {
    readUnreadMessages: async () => [],
    isStructuredProtocolMessage: text => text.startsWith('protocol:'),
    isIdleNotification: text =>
      text.startsWith('idle:') ? { from: text.slice(5) } : null,
    markMessagesAsReadByPredicate: async () => {},
    isShutdownApproved: () => null,
    removeTeammateFromTeamFile: () => {},
    unassignTeammateTasks: async () => {},
    removeTeammateFromState: () => {},
    markInboxMessagesProcessed: () => {},
    logDebug: () => {},
    ...overrides,
  }
}

describe('teammate mailbox attachment application flow', () => {
  test('short-circuits disabled mailbox gates before reading state', async () => {
    let reads = 0
    const result = await getTeammateMailboxAttachments(
      input({ enabled: false }),
      dependencies({
        readUnreadMessages: async () => {
          reads++
          return []
        },
      }),
    )

    expect(result).toEqual([])
    expect(reads).toBe(0)
  })

  test('filters protocol messages, aggregates sources, and marks both sources', async () => {
    const marked: string[] = []
    const processed: string[][] = []
    const pending: MailboxInboxMessage = {
      ...message('lead', 'hello', '2'),
      id: 'pending-1',
    }

    const result = await getTeammateMailboxAttachments(
      input({ pendingInboxMessages: [pending] }),
      dependencies({
        readUnreadMessages: async () => [
          message('alice', 'protocol:permission', '1'),
          message('alice', 'hello', '2'),
        ],
        markMessagesAsReadByPredicate: async (_agent, predicate) => {
          if (predicate(message('alice', 'hello', '2'))) marked.push('alice')
        },
        markInboxMessagesProcessed: ids => processed.push([...ids]),
      }),
    )

    expect(result).toEqual([
      {
        type: 'teammate_mailbox',
        messages: [
          message('alice', 'hello', '2'),
          message('lead', 'hello', '2'),
        ],
      },
    ])
    expect(marked).toEqual(['alice'])
    expect(processed).toEqual([['pending-1']])
  })

  test('processes shutdown approvals for the team lead before marking pending messages', async () => {
    const events: string[] = []
    const shutdown = JSON.stringify({ type: 'shutdown_approved', from: 'alice' })

    await getTeammateMailboxAttachments(
      input({
        envAgentName: undefined,
        teamLead: true,
        teamContext: { teammates: { 'alice-id': { name: 'alice' } } },
        leadAgentName: 'team-lead',
        pendingInboxMessages: [
          { ...message('alice', shutdown, '1'), id: 'pending-1' },
        ],
      }),
      dependencies({
        removeTeammateFromTeamFile: () => events.push('remove-file'),
        unassignTeammateTasks: async () => events.push('unassign'),
        removeTeammateFromState: () => events.push('remove-state'),
        markInboxMessagesProcessed: () => events.push('process-inbox'),
        isShutdownApproved: text =>
          text === shutdown ? { from: 'alice' } : null,
      }),
    )

    expect(events).toEqual([
      'remove-file',
      'unassign',
      'remove-state',
      'process-inbox',
    ])
  })
})
