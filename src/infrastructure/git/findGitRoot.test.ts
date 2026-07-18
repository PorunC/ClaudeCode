import { mkdtemp, mkdir, rm, writeFile } from 'fs/promises'
import { tmpdir } from 'os'
import { join } from 'path'
import { describe, expect, test } from 'bun:test'
import { findGitRoot } from './findGitRoot.js'

describe('git root infrastructure adapter', () => {
  test('finds a repository from a nested directory and worktree file', async () => {
    const base = await mkdtemp(join(tmpdir(), 'claude-find-git-root-'))
    try {
      const repo = join(base, 'repo')
      const nested = join(repo, 'src', 'nested')
      await mkdir(join(repo, '.git'), { recursive: true })
      await mkdir(nested, { recursive: true })

      findGitRoot.cache.clear()
      expect(findGitRoot(nested)).toBe(repo.normalize('NFC'))

      const worktree = join(base, 'worktree')
      const worktreeNested = join(worktree, 'src')
      await mkdir(worktreeNested, { recursive: true })
      await writeFile(join(worktree, '.git'), 'gitdir: ../git-data\n')

      findGitRoot.cache.clear()
      expect(findGitRoot(worktreeNested)).toBe(worktree.normalize('NFC'))
    } finally {
      findGitRoot.cache.clear()
      await rm(base, { recursive: true, force: true })
    }
  })

  test('returns null when no repository marker exists', async () => {
    const base = await mkdtemp(join(tmpdir(), 'claude-find-git-root-'))
    try {
      const nested = join(base, 'outside')
      await mkdir(nested, { recursive: true })
      findGitRoot.cache.clear()
      expect(findGitRoot(nested)).toBeNull()
    } finally {
      findGitRoot.cache.clear()
      await rm(base, { recursive: true, force: true })
    }
  })
})
