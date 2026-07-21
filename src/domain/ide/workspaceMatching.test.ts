import { describe, expect, test } from 'bun:test'
import { isPathWithinIdeWorkspace } from './workspaceMatching.js'

describe('IDE workspace matching', () => {
  test('accepts the workspace root and descendants but not prefix siblings', () => {
    expect(
      isPathWithinIdeWorkspace('/repo', '/repo', '/', false),
    ).toBe(true)
    expect(
      isPathWithinIdeWorkspace('/repo/packages/app', '/repo', '/', false),
    ).toBe(true)
    expect(
      isPathWithinIdeWorkspace('/repository', '/repo', '/', false),
    ).toBe(false)
  })

  test('preserves Windows drive-letter-only case normalization', () => {
    expect(
      isPathWithinIdeWorkspace(
        'c:\\repo\\src',
        'C:\\repo',
        '\\',
        true,
      ),
    ).toBe(true)
    expect(
      isPathWithinIdeWorkspace(
        'C:\\Repo\\src',
        'c:\\repo',
        '\\',
        true,
      ),
    ).toBe(false)
  })
})
