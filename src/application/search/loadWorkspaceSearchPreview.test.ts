import { describe, expect, test } from 'bun:test'
import {
  createLoadWorkspaceSearchPreview,
  type WorkspaceSearchPreviewDependencies,
} from './loadWorkspaceSearchPreview.js'

function dependencies(
  events: unknown[],
  content = 'preview',
): WorkspaceSearchPreviewDependencies {
  return {
    async readFileRange(filePath, offset, maxLines, signal) {
      events.push([
        'read',
        filePath,
        offset,
        maxLines,
        signal,
      ])
      return content
    },
  }
}

describe('workspace search preview Application flow', () => {
  test('loads a quick-open preview from the beginning', async () => {
    const events: unknown[] = []
    const signal = new AbortController().signal
    const loadPreview = createLoadWorkspaceSearchPreview(
      dependencies(events, 'quick preview'),
    )

    await expect(
      loadPreview({
        surface: 'quick-open',
        filePath: 'src/quick.ts',
        maxLines: 20,
        signal,
      }),
    ).resolves.toEqual({
      filePath: 'src/quick.ts',
      content: 'quick preview',
    })
    expect(events).toEqual([
      ['read', 'src/quick.ts', 0, 20, signal],
    ])
  })

  test('loads global-search context around the selected line', async () => {
    const events: unknown[] = []
    const signal = new AbortController().signal
    const loadPreview = createLoadWorkspaceSearchPreview(
      dependencies(events, 'global preview'),
    )

    await expect(
      loadPreview({
        surface: 'global-search',
        filePath: 'src/global.ts',
        line: 12,
        contextLines: 4,
        signal,
      }),
    ).resolves.toEqual({
      filePath: 'src/global.ts',
      line: 12,
      content: 'global preview',
    })
    expect(events).toEqual([
      ['read', 'src/global.ts', 7, 9, signal],
    ])
  })

  test('clamps global-search context at the beginning of a file', async () => {
    const events: unknown[] = []
    const signal = new AbortController().signal
    const loadPreview = createLoadWorkspaceSearchPreview(
      dependencies(events),
    )

    await loadPreview({
      surface: 'global-search',
      filePath: 'src/top.ts',
      line: 2,
      contextLines: 4,
      signal,
    })

    expect(events).toEqual([
      ['read', 'src/top.ts', 0, 9, signal],
    ])
  })

  test('propagates reader failures without replacing UI copy', async () => {
    const failure = new Error('read failed')
    const loadPreview = createLoadWorkspaceSearchPreview({
      readFileRange: async () => {
        throw failure
      },
    })

    await expect(
      loadPreview({
        surface: 'quick-open',
        filePath: 'src/failure.ts',
        maxLines: 7,
        signal: new AbortController().signal,
      }),
    ).rejects.toBe(failure)
  })

  test('keeps filesystem, path, runtime, and UI dependencies out of Application', async () => {
    const [source, runtimeSource] = await Promise.all([
      Bun.file(
        new URL('./loadWorkspaceSearchPreview.ts', import.meta.url),
      ).text(),
      Bun.file(
        new URL('./workspaceSearchRuntime.ts', import.meta.url),
      ).text(),
    ])

    for (const applicationSource of [source, runtimeSource]) {
      expect(applicationSource).not.toContain('readFileInRange')
      expect(applicationSource).not.toContain("from 'path")
      expect(applicationSource).not.toContain('getCwd')
      expect(applicationSource).not.toContain('process.')
      expect(applicationSource).not.toContain('Bun.')
      expect(applicationSource).not.toContain('react')
      expect(applicationSource).not.toContain('infrastructure/')
      expect(applicationSource).not.toContain('bootstrap/')
    }
  })
})
