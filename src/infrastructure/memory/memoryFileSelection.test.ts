import { describe, expect, test } from 'bun:test'
import {
  createMemoryFileSelectionQuery,
  type MemoryFileSelectionDependencies,
} from './memoryFileSelection.js'

function createDependencies(
  events: unknown[],
  overrides: Partial<MemoryFileSelectionDependencies> = {},
): MemoryFileSelectionDependencies {
  const files = Promise.resolve([
    { path: '/workspace/CLAUDE.md', type: 'Project' },
  ])
  return {
    getFiles: () => {
      events.push(['files'])
      return files
    },
    getConfigHomeDirectory: () => {
      events.push(['config-home'])
      return '/home/user/.claude'
    },
    getOriginalCwd: () => {
      events.push(['original-cwd'])
      return '/workspace'
    },
    getDisplayPath: path => {
      events.push(['display-path', path])
      return `display:${path}`
    },
    isProjectInGitRepo: cwd => {
      events.push(['is-git', cwd])
      return true
    },
    ...overrides,
  }
}

describe('memory file selection infrastructure', () => {
  test('preserves the memoized file Promise identity', () => {
    const events: unknown[] = []
    const dependencies = createDependencies(events)
    const files = dependencies.getFiles()
    events.length = 0
    const query = createMemoryFileSelectionQuery({
      ...dependencies,
      getFiles: () => {
        events.push(['files'])
        return files
      },
    })

    expect(query.getFiles()).toBe(files)
    expect(query.getFiles()).toBe(files)
    expect(events).toEqual([['files'], ['files']])
  })

  test('derives user and project paths from live runtime context', () => {
    const events: unknown[] = []
    let cwd = '/workspace/one'
    const query = createMemoryFileSelectionQuery(
      createDependencies(events, {
        getOriginalCwd: () => {
          events.push(['original-cwd', cwd])
          return cwd
        },
      }),
    )

    expect(query.getUserMemoryPath()).toBe(
      '/home/user/.claude/CLAUDE.md',
    )
    expect(query.getProjectMemoryPath()).toBe(
      '/workspace/one/CLAUDE.md',
    )
    cwd = '/workspace/two'
    expect(query.getProjectMemoryPath()).toBe(
      '/workspace/two/CLAUDE.md',
    )
    expect(query.getDisplayPath('/workspace/two/CLAUDE.md')).toBe(
      'display:/workspace/two/CLAUDE.md',
    )
    expect(events).toEqual([
      ['config-home'],
      ['original-cwd', '/workspace/one'],
      ['original-cwd', '/workspace/two'],
      ['display-path', '/workspace/two/CLAUDE.md'],
    ])
  })

  test('checks Git status with the live original cwd', () => {
    const events: unknown[] = []
    const query = createMemoryFileSelectionQuery(
      createDependencies(events),
    )

    expect(query.isProjectInGitRepo()).toBe(true)
    expect(events).toEqual([
      ['original-cwd'],
      ['is-git', '/workspace'],
    ])
  })
})
