import { describe, expect, test } from 'bun:test'
import { validateWorktreeSlug } from './worktreeSlug.js'

describe('worktree slug policy', () => {
  test('accepts established segment characters and nested names', () => {
    for (const slug of [
      'task',
      'Feature-123_fix.v2',
      'user/feature-123',
      'a'.repeat(64),
    ]) {
      expect(() => validateWorktreeSlug(slug)).not.toThrow()
    }
  })

  test('rejects names longer than 64 characters with the original count', () => {
    const slug = 'a'.repeat(65)
    expect(() => validateWorktreeSlug(slug)).toThrow(
      'Invalid worktree name: must be 64 characters or fewer (got 65)',
    )
  })

  test('rejects dot traversal segments with the original message', () => {
    for (const slug of ['.', '..', 'user/../task', './task']) {
      expect(() => validateWorktreeSlug(slug)).toThrow(
        `Invalid worktree name "${slug}": must not contain "." or ".." path segments`,
      )
    }
  })

  test('rejects empty and unsupported segments with the original message', () => {
    for (const slug of [
      '',
      '/task',
      'task/',
      'user//task',
      'feature name',
      'feature\\name',
      'feature:name',
    ]) {
      expect(() => validateWorktreeSlug(slug)).toThrow(
        `Invalid worktree name "${slug}": each "/"-separated segment must be non-empty and contain only letters, digits, dots, underscores, and dashes`,
      )
    }
  })
})
