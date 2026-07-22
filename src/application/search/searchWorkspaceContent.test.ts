import { describe, expect, test } from 'bun:test'
import {
  createSearchWorkspaceContent,
  type SearchWorkspaceContentDependencies,
  type WorkspaceSearchMatch,
} from './searchWorkspaceContent.js'

function match(file: string, line: number): WorkspaceSearchMatch {
  return { file, line, text: file }
}

function request(
  events: unknown[],
  controller: AbortController,
  initial: readonly WorkspaceSearchMatch[] = [],
) {
  let matches = initial
  return {
    request: {
      query: 'needle',
      signal: controller.signal,
      abort() {
        events.push(['abort'])
        controller.abort()
      },
      updateMatches(
        update: (
          current: readonly WorkspaceSearchMatch[],
        ) => readonly WorkspaceSearchMatch[],
      ) {
        matches = update(matches)
        events.push(['matches', matches])
      },
      onTruncated() {
        events.push(['truncated'])
      },
    },
    getMatches: () => matches,
  }
}

describe('workspace content search Application flow', () => {
  test('streams, normalizes, and merges batches in order', async () => {
    const events: unknown[] = []
    const signal = new AbortController()
    const state = request(events, signal, [match('src/existing.ts', 1)])
    const dependencies: SearchWorkspaceContentDependencies = {
      getWorkspaceRoot() {
        events.push(['root'])
        return '/workspace'
      },
      toDisplayPath(root, filePath) {
        events.push(['path', root, filePath])
        return filePath.replace('/workspace/', '')
      },
      async streamLines(query, root, maxPerFile, receivedSignal, onLines) {
        events.push([
          'stream',
          query,
          root,
          maxPerFile,
          receivedSignal,
        ])
        onLines([
          '/workspace/src/existing.ts:1:duplicate',
          '/workspace/src/new.ts:2:new',
          'invalid',
        ])
      },
    }

    await createSearchWorkspaceContent(dependencies)(state.request)

    expect(state.getMatches()).toEqual([
      match('src/existing.ts', 1),
      { file: 'src/new.ts', line: 2, text: 'new' },
    ])
    expect(events).toEqual([
      ['root'],
      ['stream', 'needle', '/workspace', 10, signal.signal],
      ['path', '/workspace', '/workspace/src/existing.ts'],
      ['path', '/workspace', '/workspace/src/new.ts'],
      [
        'matches',
        [
          match('src/existing.ts', 1),
          { file: 'src/new.ts', line: 2, text: 'new' },
        ],
      ],
    ])
  })

  test('clears stale matches after an empty successful search', async () => {
    const events: unknown[] = []
    const controller = new AbortController()
    const state = request(events, controller, [match('stale.ts', 1)])
    const search = createSearchWorkspaceContent({
      getWorkspaceRoot: () => '/workspace',
      toDisplayPath: (_root, filePath) => filePath,
      streamLines: async (_query, _root, _max, _signal, onLines) => {
        onLines(['invalid'])
      },
    })

    await search(state.request)

    expect(state.getMatches()).toEqual([])
    expect(events).toEqual([['matches', []]])
  })

  test('clears stale matches and propagates a non-abort stream failure', async () => {
    const events: unknown[] = []
    const controller = new AbortController()
    const state = request(events, controller, [match('stale.ts', 1)])
    const failure = new Error('ripgrep failed')
    const search = createSearchWorkspaceContent({
      getWorkspaceRoot: () => '/workspace',
      toDisplayPath: (_root, filePath) => filePath,
      streamLines: async () => {
        throw failure
      },
    })

    await expect(search(state.request)).rejects.toBe(failure)
    expect(state.getMatches()).toEqual([])
    expect(events).toEqual([['matches', []]])
  })

  test('caps results and aborts before publishing truncation', async () => {
    const events: unknown[] = []
    const controller = new AbortController()
    const state = request(events, controller)
    const search = createSearchWorkspaceContent({
      getWorkspaceRoot: () => '/workspace',
      toDisplayPath: (_root, filePath) => filePath,
      streamLines: async (_query, _root, _max, _signal, onLines) => {
        onLines(
          Array.from(
            { length: 501 },
            (_, index) => `file-${index}.ts:${index + 1}:text`,
          ),
        )
      },
    })

    await search(state.request)

    expect(state.getMatches()).toHaveLength(500)
    expect(events.at(-2)).toEqual(['abort'])
    expect(events.at(-1)).toEqual(['truncated'])
  })

  test('does not clear matches after external cancellation', async () => {
    const events: unknown[] = []
    const controller = new AbortController()
    const initial = [match('kept.ts', 1)]
    const state = request(events, controller, initial)
    const search = createSearchWorkspaceContent({
      getWorkspaceRoot: () => '/workspace',
      toDisplayPath: (_root, filePath) => filePath,
      streamLines: async () => {
        controller.abort()
      },
    })

    await search(state.request)

    expect(state.getMatches()).toBe(initial)
    expect(events).toEqual([])
  })

  test('keeps process, filesystem, runtime, and UI dependencies out of Application', async () => {
    const source = await Bun.file(
      new URL('./searchWorkspaceContent.ts', import.meta.url),
    ).text()

    expect(source).not.toContain('ripGrepStream')
    expect(source).not.toContain('getCwd')
    expect(source).not.toContain('relativePath')
    expect(source).not.toContain('process.')
    expect(source).not.toContain('Bun.')
    expect(source).not.toContain('react')
    expect(source).not.toContain('infrastructure/')
    expect(source).not.toContain('bootstrap/')
  })
})
