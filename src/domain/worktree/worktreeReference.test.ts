import { describe, expect, test } from 'bun:test'
import { parsePRReference } from './worktreeReference.js'

describe('worktree pull request reference policy', () => {
  test.each([
    ['#42', 42],
    ['#0042', 42],
    ['https://github.com/owner/repo/pull/42', 42],
    ['http://github.com/owner/repo/pull/42/', 42],
    ['https://ghe.example.com/owner/repo/pull/42?tab=files', 42],
    ['https://ghe.example.com/owner/repo/pull/42#discussion', 42],
  ])('parses %s', (input, expected) => {
    expect(parsePRReference(input)).toBe(expected)
  })

  test.each([
    '',
    '42',
    '#-1',
    '#1/path',
    'https://github.com/owner/repo/pulls/42',
    'https://gitlab.com/owner/repo/-/merge_requests/42',
    'https://github.com/owner/repo/pull/42/files',
  ])('rejects %s', input => {
    expect(parsePRReference(input)).toBeNull()
  })
})
