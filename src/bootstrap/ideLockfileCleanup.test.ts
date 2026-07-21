import { expect, test } from 'bun:test'
import { cleanupStaleIdeLockfiles } from './ideLockfileCleanup.js'
import { cleanupStaleIdeLockfiles as compatibilityCleanup } from '../utils/ide.js'

test('preserves the stale lockfile cleanup compatibility identity', () => {
  expect(compatibilityCleanup).toBe(cleanupStaleIdeLockfiles)
  expect(cleanupStaleIdeLockfiles.name).toBe('cleanupStaleIdeLockfiles')
  expect(cleanupStaleIdeLockfiles.length).toBe(0)
  expect(cleanupStaleIdeLockfiles.constructor.name).toBe('AsyncFunction')
})

test('composes cleanup ports outside the IDE compatibility module', async () => {
  const [bootstrap, compatibility, application] = await Promise.all([
    Bun.file(new URL('./ideLockfileCleanup.ts', import.meta.url)).text(),
    Bun.file(new URL('../utils/ide.ts', import.meta.url)).text(),
    Bun.file(
      new URL(
        '../application/ide/cleanupStaleLockfiles.ts',
        import.meta.url,
      ),
    ).text(),
  ])

  expect(bootstrap).toContain('/application/ide/cleanupStaleLockfiles.js')
  expect(bootstrap).toContain('/infrastructure/ide/connectionProbe.js')
  expect(bootstrap).toContain('/infrastructure/ide/lockfileStorage.js')
  expect(bootstrap).toContain('/infrastructure/process/processLiveness.js')
  expect(compatibility).toContain('/bootstrap/ideLockfileCleanup.js')
  expect(compatibility).not.toContain('/infrastructure/ide/connectionProbe.js')
  expect(compatibility).not.toContain(
    '/infrastructure/process/processLiveness.js',
  )
  expect(compatibility).not.toContain('function checkIdeConnection')
  expect(compatibility).not.toContain('function isProcessRunning')
  expect(compatibility).not.toContain(
    'export async function cleanupStaleIdeLockfiles',
  )
  expect(application).not.toContain('process.')
  expect(application).not.toContain('/infrastructure/')
  expect(application).not.toContain('/utils/')
})
