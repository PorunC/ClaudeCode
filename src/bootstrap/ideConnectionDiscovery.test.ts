import { expect, test } from 'bun:test'
import {
  detectIDEs,
  findAvailableIDE,
} from './ideConnectionDiscovery.js'
import {
  detectIDEs as compatibilityDetectIDEs,
  findAvailableIDE as compatibilityFindAvailableIDE,
} from '../utils/ide.js'

test('preserves IDE connection discovery facade identities', () => {
  expect(compatibilityDetectIDEs).toBe(detectIDEs)
  expect(compatibilityFindAvailableIDE).toBe(findAvailableIDE)
  expect(detectIDEs.length).toBe(1)
  expect(findAvailableIDE.length).toBe(0)
})

test('keeps discovery I/O in composition and out of active callers', async () => {
  const [
    compatibility,
    integration,
    command,
    statusIndicator,
    statusNotifications,
  ] =
    await Promise.all([
      Bun.file(new URL('../utils/ide.ts', import.meta.url)).text(),
      Bun.file(new URL('./ideIntegration.ts', import.meta.url)).text(),
      Bun.file(new URL('../commands/ide/ide.tsx', import.meta.url)).text(),
      Bun.file(
        new URL(
          '../hooks/notifs/useIDEStatusIndicator.tsx',
          import.meta.url,
        ),
      ).text(),
      Bun.file(
        new URL('./ideStatusNotifications.ts', import.meta.url),
      ).text(),
    ])

  expect(compatibility).toContain('/bootstrap/ideConnectionDiscovery.js')
  expect(compatibility).not.toContain('makeAncestorPidLookup')
  expect(compatibility).not.toContain('currentIDESearch')
  expect(compatibility).not.toContain('CLAUDE_CODE_IDE_SKIP_VALID_CHECK')
  expect(integration).toContain("from './ideConnectionDiscovery.js'")
  expect(command).toContain('/bootstrap/ideConnectionDiscovery.js')
  expect(statusIndicator).toContain('/bootstrap/ideStatusNotifications.js')
  expect(statusIndicator).not.toContain(
    '/bootstrap/ideConnectionDiscovery.js',
  )
  expect(statusNotifications).toContain(
    "from './ideConnectionDiscovery.js'",
  )
})
