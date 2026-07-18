import { describe, expect, test } from 'bun:test'
import { detectTeleportPrerequisiteErrors } from './prerequisites.js'

describe('teleport prerequisite infrastructure', () => {
  test('maps login and dirty-repository probes to established errors', async () => {
    const errors = await detectTeleportPrerequisiteErrors({
      checkNeedsLogin: async () => true,
      checkIsGitClean: async () => false,
    })

    expect([...errors]).toEqual(['needsLogin', 'needsGitStash'])
  })

  test('returns no errors for an authenticated clean repository', async () => {
    const errors = await detectTeleportPrerequisiteErrors({
      checkNeedsLogin: async () => false,
      checkIsGitClean: async () => true,
    })

    expect(errors.size).toBe(0)
  })
})
