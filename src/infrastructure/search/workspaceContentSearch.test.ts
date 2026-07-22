import { describe, expect, test } from 'bun:test'
import {
  createWorkspaceContentSearchInfrastructure,
  type WorkspaceContentSearchInfrastructureDependencies,
} from './workspaceContentSearch.js'

describe('workspace content search Infrastructure adapter', () => {
  test('owns root lookup, path projection, and exact ripgrep arguments', async () => {
    const events: unknown[] = []
    const signal = new AbortController().signal
    const onLines = (lines: readonly string[]) => {
      events.push(['lines', lines])
    }
    const dependencies: WorkspaceContentSearchInfrastructureDependencies = {
      getCwd() {
        events.push(['cwd'])
        return '/workspace'
      },
      relativePath(root, filePath) {
        events.push(['relative', root, filePath])
        return filePath.startsWith(root)
          ? filePath.slice(root.length + 1)
          : '../outside.ts'
      },
      async ripGrepStream(args, target, receivedSignal, receivedOnLines) {
        events.push([
          'ripgrep',
          args,
          target,
          receivedSignal,
          receivedOnLines,
        ])
        receivedOnLines(['src/a.ts:1:text'])
      },
    }
    const infrastructure =
      createWorkspaceContentSearchInfrastructure(dependencies)

    expect(infrastructure.getWorkspaceRoot()).toBe('/workspace')
    expect(
      infrastructure.toDisplayPath('/workspace', '/workspace/src/a.ts'),
    ).toBe('src/a.ts')
    expect(
      infrastructure.toDisplayPath('/workspace', '/outside.ts'),
    ).toBe('/outside.ts')
    await infrastructure.streamLines(
      'needle',
      '/workspace',
      10,
      signal,
      onLines,
    )

    expect(events).toEqual([
      ['cwd'],
      ['relative', '/workspace', '/workspace/src/a.ts'],
      ['relative', '/workspace', '/outside.ts'],
      [
        'ripgrep',
        [
          '-n',
          '--no-heading',
          '-i',
          '-m',
          '10',
          '-F',
          '-e',
          'needle',
        ],
        '/workspace',
        signal,
        onLines,
      ],
      ['lines', ['src/a.ts:1:text']],
    ])
  })

  test('owns cwd, path, and concrete process access', async () => {
    const source = await Bun.file(
      new URL('./workspaceContentSearch.ts', import.meta.url),
    ).text()

    expect(source).toContain("from '../../utils/cwd.js'")
    expect(source).toContain(
      "from '../../utils/permissions/filesystem.js'",
    )
    expect(source).toContain("from '../../utils/ripgrep.js'")
    expect(source).not.toContain('react')
    expect(source).not.toContain('components/')
    expect(source).not.toContain('screens/')
  })
})
