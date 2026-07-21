import { expect, test } from 'bun:test'
import {
  getIdeLockfilesPaths,
  getSortedIdeLockfiles,
} from '../infrastructure/ide/lockfileStorage.js'
import {
  getIdeLockfilesPaths as compatibilityGetPaths,
  getSortedIdeLockfiles as compatibilityGetSorted,
} from '../utils/ide.js'

test('preserves IDE lockfile storage compatibility identities', () => {
  expect(compatibilityGetPaths).toBe(getIdeLockfilesPaths)
  expect(compatibilityGetSorted).toBe(getSortedIdeLockfiles)
})

test('keeps lockfile filesystem details out of the IDE compatibility module', async () => {
  const source = await Bun.file(
    new URL('../utils/ide.ts', import.meta.url),
  ).text()

  expect(source).toContain('/infrastructure/ide/lockfileStorage.js')
  expect(source).not.toContain('type LockfileJsonContent')
  expect(source).not.toContain('function getWindowsUserProfile')
  expect(source).not.toContain('export async function getSortedIdeLockfiles')
  expect(source).not.toContain('export async function getIdeLockfilesPaths')
  expect(source).not.toContain('lockfiles.map(readIdeLockfile)')
})
