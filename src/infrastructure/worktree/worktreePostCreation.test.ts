import { expect, test } from 'bun:test'
import { mkdtemp, rm } from 'fs/promises'
import { tmpdir } from 'os'
import { join } from 'path'
import {
  copyWorktreeIncludeFiles,
  performWorktreePostCreationSetup,
} from './worktreePostCreation.js'
import { copyWorktreeIncludeFiles as legacyCopyWorktreeIncludeFiles } from '../../utils/worktree.js'

test('a missing .worktreeinclude preserves the empty copy result', async () => {
  const root = await mkdtemp(join(tmpdir(), 'worktree-post-creation-'))
  try {
    await expect(
      copyWorktreeIncludeFiles(root, join(root, 'worktree')),
    ).resolves.toEqual([])
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('the worktree facade preserves the include-copy function identity', () => {
  expect(legacyCopyWorktreeIncludeFiles).toBe(copyWorktreeIncludeFiles)
})

test('post-creation setup is owned by Infrastructure only', async () => {
  const worktreeSource = await Bun.file(
    new URL('../../utils/worktree.ts', import.meta.url),
  ).text()
  const infrastructureSource = await Bun.file(
    new URL('./worktreePostCreation.ts', import.meta.url),
  ).text()

  expect(worktreeSource).not.toContain('GIT_TERMINAL_PROMPT')
  expect(worktreeSource).not.toContain('.worktreeinclude patterns')
  expect(infrastructureSource).toContain(
    'export async function performWorktreePostCreationSetup',
  )
  expect(typeof performWorktreePostCreationSetup).toBe('function')
})
