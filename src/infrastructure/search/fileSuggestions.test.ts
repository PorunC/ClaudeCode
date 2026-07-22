import { describe, expect, test } from 'bun:test'
import {
  generateFileSuggestions,
  pathListSignature,
} from './fileSuggestions.js'

describe('workspace file suggestion Infrastructure adapter', () => {
  test('preserves the empty-query fast path without touching the runtime', async () => {
    await expect(
      generateFileSuggestions(
        (() => {
          throw new Error('runtime must not be consumed')
        }) as never,
        '',
        false,
      ),
    ).resolves.toEqual([])
  })

  test('preserves the path-list signature contract', () => {
    expect(pathListSignature([])).toBe('0:811c9dc5')
    expect(pathListSignature(['src/a.ts', 'src/b.ts'])).toBe(
      pathListSignature(['src/a.ts', 'src/b.ts']),
    )
  })

  test('owns external file discovery and returns an Application model', async () => {
    const source = await Bun.file(
      new URL('./fileSuggestions.ts', import.meta.url),
    ).text()

    expect(source).toContain(
      "from '../../application/search/loadWorkspaceFileSuggestions.js'",
    )
    expect(source).toContain("from '../../native-ts/file-index/index.js'")
    expect(source).toContain("from '../../utils/ripgrep.js'")
    expect(source).not.toContain('/components/')
    expect(source).not.toContain('react')
  })
})
