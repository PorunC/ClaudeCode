import { mkdtemp, rm, stat, writeFile } from 'fs/promises'
import { tmpdir } from 'os'
import { join } from 'path'
import { describe, expect, test } from 'bun:test'
import {
  readReadStateSeedContent,
  readReadStateSeedMtime,
} from './readStateSeedFile.js'

describe('read-state seed filesystem adapter', () => {
  test('reads the file mtime and raw UTF-8 content', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'claude-code-seed-'))
    const filePath = join(directory, 'observed.txt')
    const rawContent = '\ufeffline one\r\nline two'

    try {
      await writeFile(filePath, rawContent, 'utf8')
      const expectedStats = await stat(filePath)

      expect(await readReadStateSeedMtime(filePath)).toBe(expectedStats.mtimeMs)
      expect(await readReadStateSeedContent(filePath)).toBe(rawContent)
    } finally {
      await rm(directory, { recursive: true, force: true })
    }
  })

  test('preserves the established missing-file rejection', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'claude-code-seed-'))
    const filePath = join(directory, 'missing.txt')

    try {
      await expect(readReadStateSeedMtime(filePath)).rejects.toThrow()
      await expect(readReadStateSeedContent(filePath)).rejects.toThrow()
    } finally {
      await rm(directory, { recursive: true, force: true })
    }
  })

  test('keeps concrete filesystem access inside Infrastructure', async () => {
    const source = await Bun.file(
      new URL('./readStateSeedFile.ts', import.meta.url),
    ).text()

    expect(source).toContain("from 'fs/promises'")
    expect(source).not.toContain('application/')
    expect(source).not.toContain('cli/')
  })
})
