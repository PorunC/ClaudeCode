import { describe, expect, test } from 'bun:test'
import { resolve } from 'path'
import { resolveWorkspaceFilePath } from './workspaceFileEditor.js'

describe('workspace file editor Infrastructure adapter', () => {
  test('resolves relative files from the active workspace', () => {
    expect(resolveWorkspaceFilePath('src/index.ts', '/workspace')).toBe(
      resolve('/workspace', 'src/index.ts'),
    )
  })

  test('preserves absolute file paths', () => {
    expect(
      resolveWorkspaceFilePath('/other/project/index.ts', '/workspace'),
    ).toBe(resolve('/other/project/index.ts'))
  })

  test('owns cwd resolution and the concrete editor boundary', async () => {
    const source = await Bun.file(
      new URL('./workspaceFileEditor.ts', import.meta.url),
    ).text()

    expect(source).toContain("from 'path'")
    expect(source).toContain("from '../../utils/cwd.js'")
    expect(source).toContain("from '../../utils/editor.js'")
    expect(source).toContain('openFileInExternalEditor(')
    expect(source).not.toContain('react')
    expect(source).not.toContain('components/')
    expect(source).not.toContain('screens/')
  })
})
