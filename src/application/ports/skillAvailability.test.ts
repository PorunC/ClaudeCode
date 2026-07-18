import { describe, expect, test } from 'bun:test'
import {
  hasInvocableSkills,
  resetSkillAvailabilityProvider,
  setSkillAvailabilityProvider,
} from './skillAvailability.js'

describe('skill availability port', () => {
  test('delegates prompt composition to the configured provider', async () => {
    setSkillAvailabilityProvider(async cwd => cwd === '/workspace')

    await expect(hasInvocableSkills('/workspace')).resolves.toBe(true)
    await expect(hasInvocableSkills('/other')).resolves.toBe(false)

    resetSkillAvailabilityProvider()
    await expect(hasInvocableSkills('/workspace')).resolves.toBe(false)
  })
})
