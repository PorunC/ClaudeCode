import { describe, expect, test } from 'bun:test'
import { getMemoryDisplayPath } from './memoryPath.js'

describe('memory path infrastructure', () => {
  test('reads home and cwd before applying platform-relative paths', () => {
    const events: unknown[] = []
    expect(
      getMemoryDisplayPath('/home/user/project/CLAUDE.md', {
        homeDirectory: () => {
          events.push('home')
          return '/home/user'
        },
        currentDirectory: () => {
          events.push('cwd')
          return '/home/user/project'
        },
        relative: (from, to) => {
          events.push(['relative', from, to])
          return 'CLAUDE.md'
        },
      }),
    ).toBe('./CLAUDE.md')
    expect(events).toEqual([
      'home',
      'cwd',
      [
        'relative',
        '/home/user/project',
        '/home/user/project/CLAUDE.md',
      ],
    ])
  })

  test('does not calculate a cwd-relative path outside cwd', () => {
    let relativeCalled = false
    expect(
      getMemoryDisplayPath('/external/CLAUDE.md', {
        homeDirectory: () => '/home/user',
        currentDirectory: () => '/workspace',
        relative: () => {
          relativeCalled = true
          return 'unexpected'
        },
      }),
    ).toBe('/external/CLAUDE.md')
    expect(relativeCalled).toBe(false)
  })
})
