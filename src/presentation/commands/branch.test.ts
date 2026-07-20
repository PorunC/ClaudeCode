import { describe, expect, test } from 'bun:test'
import type { UUID } from 'crypto'
import type { BranchConversationUseCase } from '../../application/session/branchConversation.js'
import type { LocalJSXCommandOnDone } from '../../types/command.js'
import { runBranchCommand } from './branch.js'

const originalSessionId = '00000000-0000-4000-8000-000000000031' as UUID
const forkSessionId = '00000000-0000-4000-8000-000000000032' as UUID

describe('branch command presentation', () => {
  test('trims input, forwards resume, and preserves resumed output', async () => {
    const events: unknown[] = []
    const resume = async () => {}
    const branch: BranchConversationUseCase = async input => {
      events.push(['input', input])
      return {
        kind: 'resumed',
        originalSessionId,
        requestedTitle: input.customTitle,
      }
    }
    const onDone: LocalJSXCommandOnDone = (message, options) => {
      events.push(['done', message, options])
    }

    await expect(
      runBranchCommand(branch, onDone, { resume }, '  Review  '),
    ).resolves.toBeNull()
    expect(events).toEqual([
      ['input', { customTitle: 'Review', resume }],
      [
        'done',
        `Branched conversation "Review". You are now in the branch.\nTo resume the original: claude -r ${originalSessionId}`,
        { display: 'system' },
      ],
    ])
  })

  test('preserves fallback output when resume is unavailable', async () => {
    const events: unknown[] = []
    const branch: BranchConversationUseCase = async input => {
      events.push(['input', input])
      return { kind: 'created', sessionId: forkSessionId }
    }

    await runBranchCommand(
      branch,
      (message, options) => events.push(['done', message, options]),
      {},
      '',
    )

    expect(events).toEqual([
      ['input', { customTitle: undefined, resume: undefined }],
      [
        'done',
        `Branched conversation. Resume with: /resume ${forkSessionId}`,
        undefined,
      ],
    ])
  })

  test('preserves Error and unknown failure output', async () => {
    for (const [failure, output] of [
      [new Error('storage failed'), 'storage failed'],
      ['failure', 'Unknown error occurred'],
    ] as const) {
      const events: unknown[] = []
      const branch: BranchConversationUseCase = async () => {
        throw failure
      }

      await runBranchCommand(
        branch,
        (message, options) => events.push([message, options]),
        {},
        undefined,
      )
      expect(events).toEqual([
        [`Failed to branch conversation: ${output}`, undefined],
      ])
    }
  })
})
