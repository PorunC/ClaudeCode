import { describe, expect, test } from 'bun:test'
import { mkdtemp, readFile, rm, writeFile } from 'fs/promises'
import { tmpdir } from 'os'
import { join } from 'path'
import {
  ensureMemoryDirectory,
  ensureMemoryFile,
  getMemoryEditorEnvironment,
} from './memoryFileEditor.js'

describe('memory file editor infrastructure', () => {
  test('creates directories and an absent memory file', async () => {
    const root = await mkdtemp(join(tmpdir(), 'claude-memory-edit-'))
    const directory = join(root, '.claude')
    const filePath = join(directory, 'CLAUDE.md')
    try {
      await ensureMemoryDirectory(directory)
      await ensureMemoryFile(filePath)
      expect(await readFile(filePath, 'utf8')).toBe('')
    } finally {
      await rm(root, { recursive: true, force: true })
    }
  })

  test('preserves an existing memory file and rejects other errors', async () => {
    const root = await mkdtemp(join(tmpdir(), 'claude-memory-edit-'))
    const filePath = join(root, 'CLAUDE.md')
    try {
      await writeFile(filePath, 'existing content', 'utf8')
      await ensureMemoryFile(filePath)
      expect(await readFile(filePath, 'utf8')).toBe('existing content')

      await expect(
        ensureMemoryFile(join(root, 'missing', 'CLAUDE.md')),
      ).rejects.toHaveProperty('code', 'ENOENT')
    } finally {
      await rm(root, { recursive: true, force: true })
    }
  })

  test('prefers VISUAL, then EDITOR, then the default editor', () => {
    const previousVisual = process.env.VISUAL
    const previousEditor = process.env.EDITOR
    try {
      process.env.VISUAL = 'code'
      process.env.EDITOR = 'vim'
      expect(getMemoryEditorEnvironment()).toEqual({
        source: '$VISUAL',
        value: 'code',
      })

      delete process.env.VISUAL
      expect(getMemoryEditorEnvironment()).toEqual({
        source: '$EDITOR',
        value: 'vim',
      })

      delete process.env.EDITOR
      expect(getMemoryEditorEnvironment()).toEqual({
        source: 'default',
        value: '',
      })
    } finally {
      if (previousVisual === undefined) delete process.env.VISUAL
      else process.env.VISUAL = previousVisual
      if (previousEditor === undefined) delete process.env.EDITOR
      else process.env.EDITOR = previousEditor
    }
  })
})
