import { describe, expect, test } from 'bun:test'
import {
  readWorkspaceFilePreviewRange,
  type WorkspaceFilePreviewDependencies,
} from './workspaceFilePreview.js'

describe('workspace file preview Infrastructure adapter', () => {
  test('resolves a workspace path and preserves range and cancellation', async () => {
    const events: unknown[] = []
    const signal = new AbortController().signal
    const dependencies: WorkspaceFilePreviewDependencies = {
      getCwd() {
        events.push(['cwd'])
        return '/workspace'
      },
      resolvePath(cwd, filePath) {
        events.push(['resolve', cwd, filePath])
        return `/resolved/${filePath}`
      },
      async readFileRange(
        filePath,
        offset,
        maxLines,
        maxBytes,
        receivedSignal,
      ) {
        events.push([
          'read',
          filePath,
          offset,
          maxLines,
          maxBytes,
          receivedSignal,
        ])
        return { content: 'loaded preview' }
      },
    }

    await expect(
      readWorkspaceFilePreviewRange(
        'src/index.ts',
        3,
        9,
        signal,
        dependencies,
      ),
    ).resolves.toBe('loaded preview')
    expect(events).toEqual([
      ['cwd'],
      ['resolve', '/workspace', 'src/index.ts'],
      ['read', '/resolved/src/index.ts', 3, 9, undefined, signal],
    ])
  })

  test('owns cwd, path, and concrete file reads', async () => {
    const source = await Bun.file(
      new URL('./workspaceFilePreview.ts', import.meta.url),
    ).text()

    expect(source).toContain("from 'path'")
    expect(source).toContain("from '../../utils/cwd.js'")
    expect(source).toContain(
      "from '../../utils/readFileInRange.js'",
    )
    expect(source).not.toContain('react')
    expect(source).not.toContain('components/')
    expect(source).not.toContain('screens/')
  })
})
