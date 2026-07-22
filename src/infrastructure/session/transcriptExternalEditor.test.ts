import { describe, expect, test } from 'bun:test'
import { mkdtempSync, readFileSync, rmSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import {
  createTranscriptExternalEditorFilePath,
  getTranscriptExternalEditorColumns,
  writeTranscriptExternalEditorFile,
} from './transcriptExternalEditor.js'

describe('transcript external editor Infrastructure adapters', () => {
  test('preserves the terminal gutter and minimum render width', () => {
    expect(getTranscriptExternalEditorColumns(160)).toBe(154)
    expect(getTranscriptExternalEditorColumns(86)).toBe(80)
    expect(getTranscriptExternalEditorColumns(40)).toBe(80)
    expect(getTranscriptExternalEditorColumns()).toBeGreaterThanOrEqual(80)
  })

  test('preserves the temporary transcript filename contract', () => {
    expect(
      createTranscriptExternalEditorFilePath('/temporary', 123456),
    ).toBe(join('/temporary', 'cc-transcript-123456.txt'))
  })

  test('writes the exact prepared transcript content', async () => {
    const directory = mkdtempSync(
      join(tmpdir(), 'claude-transcript-editor-'),
    )
    const filePath = join(directory, 'transcript.txt')
    try {
      await writeTranscriptExternalEditorFile(
        filePath,
        'first line\nsecond line',
      )
      expect(readFileSync(filePath, 'utf8')).toBe(
        'first line\nsecond line',
      )
    } finally {
      rmSync(directory, { recursive: true, force: true })
    }
  })

  test('owns terminal, temporary-file, filesystem, and editor access', async () => {
    const source = await Bun.file(
      new URL('./transcriptExternalEditor.ts', import.meta.url),
    ).text()

    expect(source).toContain("from 'fs/promises'")
    expect(source).toContain("from 'os'")
    expect(source).toContain("from 'path'")
    expect(source).toContain("from '../../utils/editor.js'")
    expect(source).toContain('process.stdout.columns')
    expect(source).toContain('openFileInExternalEditor(filePath)')
    expect(source).not.toContain('react')
    expect(source).not.toContain('screens/')
    expect(source).not.toContain('components/')
  })
})
