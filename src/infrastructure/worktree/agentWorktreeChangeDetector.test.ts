import { describe, expect, test } from 'bun:test'
import {
  hasWorktreeChanges,
  type AgentWorktreeChangeSystem,
} from './agentWorktreeChangeDetector.js'

type Result = {
  code: number
  stdout: string
}

function createSystem(
  events: unknown[],
  results: Result[],
): AgentWorktreeChangeSystem {
  return {
    executeGit: async (args, cwd) => {
      events.push(['git', args, cwd])
      return results.shift() ?? { code: 0, stdout: '' }
    },
  }
}

describe('agent worktree change detector infrastructure', () => {
  test('checks status before commits and returns false for a clean worktree', async () => {
    const events: unknown[] = []

    await expect(
      hasWorktreeChanges(
        '/worktree',
        'abc123',
        createSystem(events, [
          { code: 0, stdout: '' },
          { code: 0, stdout: '0\n' },
        ]),
      ),
    ).resolves.toBe(false)
    expect(events).toEqual([
      ['git', ['status', '--porcelain'], '/worktree'],
      [
        'git',
        ['rev-list', '--count', 'abc123..HEAD'],
        '/worktree',
      ],
    ])
  })

  for (const [name, statusResult] of [
    ['status failure', { code: 1, stdout: '' }],
    ['tracked changes', { code: 0, stdout: ' M src/file.ts\n' }],
    ['untracked changes', { code: 0, stdout: '?? output.log\n' }],
  ] as const) {
    test(`fails closed on ${name}`, async () => {
      const events: unknown[] = []

      await expect(
        hasWorktreeChanges(
          '/worktree',
          'abc123',
          createSystem(events, [statusResult]),
        ),
      ).resolves.toBe(true)
      expect(events).toEqual([
        ['git', ['status', '--porcelain'], '/worktree'],
      ])
    })
  }

  for (const [name, commitResult] of [
    ['rev-list failure', { code: 1, stdout: '' }],
    ['one new commit', { code: 0, stdout: '1\n' }],
    ['multiple new commits', { code: 0, stdout: '12\n' }],
  ] as const) {
    test(`fails closed on ${name}`, async () => {
      await expect(
        hasWorktreeChanges(
          '/worktree',
          'abc123',
          createSystem([], [
            { code: 0, stdout: '' },
            commitResult,
          ]),
        ),
      ).resolves.toBe(true)
    })
  }

  test('preserves the clean fallback for malformed commit output', async () => {
    await expect(
      hasWorktreeChanges(
        '/worktree',
        'abc123',
        createSystem([], [
          { code: 0, stdout: '  \n' },
          { code: 0, stdout: 'not-a-number\n' },
        ]),
      ),
    ).resolves.toBe(false)
  })
})
