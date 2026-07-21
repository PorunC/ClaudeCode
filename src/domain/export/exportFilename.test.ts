import { describe, expect, test } from 'bun:test'
import {
  buildDefaultExportFilename,
  extractFirstPrompt,
  formatExportTimestamp,
  normalizeExportFilename,
  sanitizeExportFilename,
  type ExportPromptMessage,
} from './exportFilename.js'

describe('export filename domain rules', () => {
  test('extracts the first user prompt from string and array content', () => {
    const stringMessages: ExportPromptMessage[] = [
      { type: 'assistant', message: { content: 'ignore me' } },
      {
        type: 'user',
        message: { content: '  First prompt line\nsecond line  ' },
      },
      { type: 'user', message: { content: 'later prompt' } },
    ]
    expect(extractFirstPrompt(stringMessages)).toBe('First prompt line')

    const arrayMessages: ExportPromptMessage[] = [
      {
        type: 'user',
        message: {
          content: [
            { type: 'image', source: 'ignored' },
            { type: 'text', text: '  Array prompt\nsecond line  ' },
          ],
        },
      },
    ]
    expect(extractFirstPrompt(arrayMessages)).toBe('Array prompt')
    expect(extractFirstPrompt([])).toBe('')
  })

  test('keeps 50 characters and truncates longer prompts to 49 plus ellipsis', () => {
    expect(extractFirstPrompt([
      { type: 'user', message: { content: 'a'.repeat(50) } },
    ])).toBe('a'.repeat(50))
    expect(extractFirstPrompt([
      { type: 'user', message: { content: 'b'.repeat(51) } },
    ])).toBe(`${'b'.repeat(49)}…`)
  })

  test('sanitizes prompt text with the restored filename rules', () => {
    expect(sanitizeExportFilename('  Hello, WORLD! -- Foo_bar  ')).toBe(
      'hello-world-foobar',
    )
    expect(sanitizeExportFilename('--- !!! ---')).toBe('')
  })

  test('normalizes extensions with the exact case-sensitive behavior', () => {
    expect([
      'conversation',
      'note.txt',
      'note.TXT',
      '.env',
      'foo.',
      'archive.tar.gz',
    ].map(normalizeExportFilename)).toEqual([
      'conversation.txt',
      'note.txt',
      'note.txt',
      '.txt',
      'foo..txt',
      'archive.tar.txt',
    ])
  })

  test('builds local timestamps and default filenames', () => {
    const date = new Date(2026, 0, 2, 3, 4, 5)
    expect(formatExportTimestamp(date)).toBe('2026-01-02-030405')
    expect(buildDefaultExportFilename('Hello, Export!', date)).toBe(
      '2026-01-02-030405-hello-export.txt',
    )
    expect(buildDefaultExportFilename('!!!', date)).toBe(
      'conversation-2026-01-02-030405.txt',
    )
    expect(buildDefaultExportFilename('', date)).toBe(
      'conversation-2026-01-02-030405.txt',
    )
  })
})
