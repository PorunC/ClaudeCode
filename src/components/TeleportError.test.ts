import { expect, test } from 'bun:test'
import { getTeleportErrors as bootstrapGetTeleportErrors } from '../bootstrap/teleportPrerequisites.js'
import { getTeleportPrerequisiteErrors } from '../infrastructure/teleport/prerequisites.js'
import { getTeleportErrors } from './TeleportError.js'

test('TeleportError compatibility facade preserves the composed detector', async () => {
  expect(bootstrapGetTeleportErrors).toBe(getTeleportPrerequisiteErrors)
  expect(getTeleportErrors).toBe(getTeleportPrerequisiteErrors)

  const source = await Bun.file(
    new URL('./TeleportError.tsx', import.meta.url),
  ).text()
  const importPaths = new Bun.Transpiler({ loader: 'tsx' })
    .scanImports(source)
    .map(imported => imported.path)

  expect(importPaths).toContain('../bootstrap/teleportPrerequisites.js')
  expect(importPaths).not.toContain(
    '../infrastructure/teleport/prerequisites.js',
  )
  expect(importPaths).not.toContain('../utils/gracefulShutdown.js')
})
