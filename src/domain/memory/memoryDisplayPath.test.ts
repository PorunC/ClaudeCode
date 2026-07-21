import { describe, expect, test } from 'bun:test'
import { selectMemoryDisplayPath } from './memoryDisplayPath.js'

describe('memory display path domain rule', () => {
  test('chooses the shorter home or cwd representation', () => {
    expect(
      selectMemoryDisplayPath(
        '/home/user/project/CLAUDE.md',
        '/home/user',
        './CLAUDE.md',
      ),
    ).toBe('./CLAUDE.md')
    expect(
      selectMemoryDisplayPath(
        '/home/user/CLAUDE.md',
        '/home/user',
        './very/long/project/path/CLAUDE.md',
      ),
    ).toBe('~/CLAUDE.md')
  })

  test('falls back through home, cwd, and absolute paths', () => {
    expect(
      selectMemoryDisplayPath(
        '/home/user/CLAUDE.md',
        '/home/user',
        null,
      ),
    ).toBe('~/CLAUDE.md')
    expect(
      selectMemoryDisplayPath('/workspace/CLAUDE.md', '/home/user', './CLAUDE.md'),
    ).toBe('./CLAUDE.md')
    expect(
      selectMemoryDisplayPath('/external/CLAUDE.md', '/home/user', null),
    ).toBe('/external/CLAUDE.md')
  })

  test('preserves the home path on equal length', () => {
    expect(selectMemoryDisplayPath('/home/a', '/home', './same')).toBe(
      '~/a',
    )
  })
})
