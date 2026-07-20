import { describe, expect, test } from 'bun:test'
import {
  classifyWorktreeChanges,
  shouldAutoRemoveWorktree,
  type WorktreeChangeSummary,
} from './worktreeExitPolicy.js'

describe('worktree exit policy', () => {
  test.each([
    [{ changedFileCount: 0, commitCount: 0 }, 'clean', true],
    [{ changedFileCount: 2, commitCount: 0 }, 'uncommitted', false],
    [{ changedFileCount: 0, commitCount: 3 }, 'commits', false],
    [
      { changedFileCount: 2, commitCount: 3 },
      'commits-and-uncommitted',
      false,
    ],
  ] as const)(
    'classifies %p as %s',
    (summary, expectedState, expectedAutoRemove) => {
      expect(classifyWorktreeChanges(summary)).toBe(expectedState)
      expect(
        shouldAutoRemoveWorktree(summary as WorktreeChangeSummary),
      ).toBe(expectedAutoRemove)
    },
  )
})
