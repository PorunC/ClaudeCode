import { expect, test } from 'bun:test'
import { getTeleportPrerequisiteErrors } from '../infrastructure/teleport/prerequisites.js'
import { getTeleportErrors } from './TeleportError.js'

test('TeleportError compatibility facade preserves the error detector', () => {
  expect(getTeleportErrors).toBe(getTeleportPrerequisiteErrors)
})
