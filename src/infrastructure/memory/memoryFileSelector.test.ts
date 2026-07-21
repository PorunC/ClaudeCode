import { describe, expect, test } from 'bun:test'
import { mkdtemp, rm, stat } from 'fs/promises'
import { tmpdir } from 'os'
import { join } from 'path'
import { ensureMemorySelectorFolder } from './memoryFileSelector.js'

describe('memory selector infrastructure', () => {
  test('creates nested folders recursively', async () => {
    const root = await mkdtemp(join(tmpdir(), 'memory-selector-'))
    const nested = join(root, 'one', 'two')

    try {
      await ensureMemorySelectorFolder(nested)
      expect((await stat(nested)).isDirectory()).toBe(true)
    } finally {
      await rm(root, { recursive: true, force: true })
    }
  })
})
