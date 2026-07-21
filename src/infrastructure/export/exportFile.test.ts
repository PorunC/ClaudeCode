import { describe, expect, test } from 'bun:test'
import { mkdtempSync, readFileSync, rmSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import { getCwd } from '../../utils/cwd.js'
import { resolveExportFilePath, writeExportFile } from './exportFile.js'

describe('export file infrastructure', () => {
  test('resolves filenames relative to the active cwd', () => {
    expect(resolveExportFilePath('conversation.txt')).toBe(
      join(getCwd(), 'conversation.txt'),
    )
  })

  test('writes the exact conversation content', () => {
    const directory = mkdtempSync(join(tmpdir(), 'claude-export-'))
    const filePath = join(directory, 'conversation.txt')
    try {
      writeExportFile(filePath, 'first line\nsecond line')
      expect(readFileSync(filePath, 'utf8')).toBe(
        'first line\nsecond line',
      )
    } finally {
      rmSync(directory, { recursive: true, force: true })
    }
  })
})
