import { describe, expect, test } from 'bun:test'
import {
  createOpenTranscriptInExternalEditor,
  type TranscriptExternalEditorDependencies,
} from './openTranscriptInExternalEditor.js'

function dependencies(
  events: unknown[],
  overrides: Partial<
    TranscriptExternalEditorDependencies<string[], string[]>
  > = {},
): TranscriptExternalEditorDependencies<string[], string[]> {
  return {
    getRenderColumns() {
      events.push(['columns'])
      return 94
    },
    async renderConversation(messages, tools, columns) {
      events.push(['render', messages, tools, columns])
      return 'first  \nsecond\t \r\nthird\t'
    },
    createFilePath() {
      events.push(['path'])
      return '/tmp/cc-transcript-123.txt'
    },
    async writeFile(filePath, content) {
      events.push(['write', filePath, content])
    },
    openFile(filePath) {
      events.push(['open', filePath])
      return true
    },
    ...overrides,
  }
}

describe('open transcript in external editor Application flow', () => {
  test('renders, trims, writes, and opens in the established order', async () => {
    const events: unknown[] = []
    const openTranscript = createOpenTranscriptInExternalEditor(
      dependencies(events),
    )

    await expect(
      openTranscript(['messages'], ['tools']),
    ).resolves.toEqual({
      filePath: '/tmp/cc-transcript-123.txt',
      opened: true,
    })
    expect(events).toEqual([
      ['columns'],
      ['render', ['messages'], ['tools'], 94],
      ['path'],
      [
        'write',
        '/tmp/cc-transcript-123.txt',
        'first\nsecond\r\nthird',
      ],
      ['open', '/tmp/cc-transcript-123.txt'],
    ])
  })

  test('reports a written file when no external editor is available', async () => {
    const events: unknown[] = []
    const openTranscript = createOpenTranscriptInExternalEditor(
      dependencies(events, {
        openFile(filePath) {
          events.push(['open:none', filePath])
          return false
        },
      }),
    )

    await expect(openTranscript([], [])).resolves.toEqual({
      filePath: '/tmp/cc-transcript-123.txt',
      opened: false,
    })
    expect(events.at(-1)).toEqual([
      'open:none',
      '/tmp/cc-transcript-123.txt',
    ])
  })

  test('stops before path and IO when rendering fails', async () => {
    const events: unknown[] = []
    const failure = new Error('render failed')
    const openTranscript = createOpenTranscriptInExternalEditor(
      dependencies(events, {
        async renderConversation(messages, tools, columns) {
          events.push(['render:failed', messages, tools, columns])
          throw failure
        },
      }),
    )

    await expect(openTranscript(['messages'], ['tools'])).rejects.toBe(
      failure,
    )
    expect(events).toEqual([
      ['columns'],
      ['render:failed', ['messages'], ['tools'], 94],
    ])
  })

  test('does not open the editor when writing fails', async () => {
    const events: unknown[] = []
    const failure = new Error('disk full')
    const openTranscript = createOpenTranscriptInExternalEditor(
      dependencies(events, {
        async writeFile(filePath, content) {
          events.push(['write:failed', filePath, content])
          throw failure
        },
      }),
    )

    await expect(openTranscript([], [])).rejects.toBe(failure)
    expect(events.at(-1)).toEqual([
      'write:failed',
      '/tmp/cc-transcript-123.txt',
      'first\nsecond\r\nthird',
    ])
    expect(events).not.toContainEqual([
      'open',
      '/tmp/cc-transcript-123.txt',
    ])
  })

  test('keeps terminal, filesystem, editor, UI, and runtime dependencies out of Application', async () => {
    const source = await Bun.file(
      new URL('./openTranscriptInExternalEditor.ts', import.meta.url),
    ).text()

    expect(source).not.toContain("from 'fs")
    expect(source).not.toContain("from 'os")
    expect(source).not.toContain("from 'path")
    expect(source).not.toContain('process.')
    expect(source).not.toContain('Bun.')
    expect(source).not.toContain('react')
    expect(source).not.toContain('ink')
    expect(source).not.toContain('utils/editor')
    expect(source).not.toContain('infrastructure/')
    expect(source).not.toContain('bootstrap/')
  })
})
