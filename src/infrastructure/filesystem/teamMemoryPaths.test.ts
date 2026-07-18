import { describe, expect, test } from 'bun:test'
import { join, sep } from 'path'
import { getTeamMemEntrypoint, getTeamMemPath } from './teamMemoryPaths.js'

describe('team-memory path infrastructure', () => {
  test('places the team directory under the supplied auto-memory root', () => {
    const readAutoMemPath = () => join(sep, 'workspace', 'memory') + sep

    expect(getTeamMemPath(readAutoMemPath)).toBe(
      (join(sep, 'workspace', 'memory', 'team') + sep).normalize('NFC'),
    )
    expect(getTeamMemEntrypoint(readAutoMemPath)).toBe(
      join(sep, 'workspace', 'memory', 'team', 'MEMORY.md'),
    )
  })
})
