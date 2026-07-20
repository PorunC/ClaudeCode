import { describe, expect, test } from 'bun:test'
import { isEphemeralWorktreeSlug } from './ephemeralWorktreePolicy.js'

describe('ephemeral worktree cleanup policy', () => {
  test.each([
    'agent-a0123def',
    'wf_01234567-abc-0',
    'wf_89abcdef-012-42',
    'wf-0',
    'wf-123',
    'bridge-session_123',
    'bridge-org_user-session_123',
    'job-template-name-0123abcd',
    `job-${'a'.repeat(55)}-0123abcd`,
  ])('recognizes feature-owned slug %s', slug => {
    expect(isEphemeralWorktreeSlug(slug)).toBe(true)
  })

  test.each([
    'agent-a0123de',
    'agent-a0123deF',
    'agent-b0123def',
    'wf_01234567-ab-0',
    'wf_01234567-abc-task',
    'wf-myfeature',
    'bridge-',
    'bridge-session--123',
    'bridge-session.123',
    'job-template-name-0123abcg',
    `job-${'a'.repeat(56)}-0123abcd`,
    'user-feature-0123abcd',
    'feature/task',
  ])('rejects user-owned or malformed slug %s', slug => {
    expect(isEphemeralWorktreeSlug(slug)).toBe(false)
  })
})
