import { describe, expect, test } from 'bun:test'
import {
  collectRecentSuccessfulTools,
  collectSurfacedMemories,
} from './memorySelectionContext.js'

describe('memory selection transcript context', () => {
  test('collects unique surfaced paths while counting every injected byte', () => {
    expect(
      collectSurfacedMemories([
        {
          type: 'attachment',
          attachment: {
            type: 'relevant_memories',
            memories: [
              { path: '/memory/a.md', content: 'abc' },
              { path: '/memory/b.md', content: 'xy' },
            ],
          },
        },
        {
          type: 'attachment',
          attachment: {
            type: 'relevant_memories',
            memories: [{ path: '/memory/a.md', content: 'new' }],
          },
        },
        { type: 'attachment', attachment: { type: 'diagnostics' } },
      ]),
    ).toEqual({
      paths: new Set(['/memory/a.md', '/memory/b.md']),
      totalBytes: 8,
    })
  })

  test('keeps only resolved tools with no failure in the current turn', () => {
    const previousUser = { type: 'user', message: { content: 'previous' } }
    const currentUser = { type: 'user', message: { content: 'current' } }
    const messages = [
      {
        type: 'assistant',
        message: {
          content: [{ type: 'tool_use', id: 'old', name: 'OldTool' }],
        },
      },
      previousUser,
      currentUser,
      {
        type: 'assistant',
        message: {
          content: [
            { type: 'tool_use', id: 'read-ok', name: 'Read' },
            { type: 'tool_use', id: 'read-failed', name: 'Read' },
            { type: 'tool_use', id: 'bash-ok', name: 'Bash' },
            { type: 'tool_use', id: 'pending', name: 'Pending' },
          ],
        },
      },
      {
        type: 'user',
        toolUseResult: {},
        message: {
          content: [
            { type: 'tool_result', tool_use_id: 'read-ok' },
            {
              type: 'tool_result',
              tool_use_id: 'read-failed',
              is_error: true,
            },
            { type: 'tool_result', tool_use_id: 'bash-ok' },
          ],
        },
      },
    ]

    expect(collectRecentSuccessfulTools(messages, currentUser)).toEqual([
      'Bash',
    ])
  })

  test('keeps the active user by identity and stops at the prior human turn', () => {
    const activeUser = { type: 'user', message: { content: 'same' } }
    const olderEqualUser = { type: 'user', message: { content: 'same' } }
    const messages = [
      olderEqualUser,
      {
        type: 'assistant',
        message: {
          content: [{ type: 'tool_use', id: 'older', name: 'Older' }],
        },
      },
      activeUser,
      {
        type: 'assistant',
        message: {
          content: [{ type: 'tool_use', id: 'current', name: 'Current' }],
        },
      },
      {
        type: 'user',
        toolUseResult: {},
        message: {
          content: [
            { type: 'tool_result', tool_use_id: 'older' },
            { type: 'tool_result', tool_use_id: 'current' },
          ],
        },
      },
    ]

    expect(collectRecentSuccessfulTools(messages, activeUser)).toEqual([
      'Current',
      'Older',
    ])
  })
})
