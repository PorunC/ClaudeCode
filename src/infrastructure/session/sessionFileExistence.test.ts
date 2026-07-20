import { describe, expect, test } from 'bun:test'
import {
  doesSessionFileExist,
  type SessionFileExistenceDependencies,
} from './sessionFileExistence.js'

function createDependencies(
  events: unknown[],
  statSync: (path: string) => unknown,
): SessionFileExistenceDependencies {
  return {
    getOriginalCwd: () => '/workspace/demo',
    getProjectDir: cwd => {
      events.push(['project-dir', cwd])
      return '/config/projects/-workspace-demo'
    },
    getFileSystem: () => {
      events.push(['filesystem'])
      return { statSync }
    },
  }
}

describe('session file existence infrastructure', () => {
  test('checks the original project transcript path synchronously', () => {
    const events: unknown[] = []
    const dependencies = createDependencies(events, path => {
      events.push(['stat', path])
      return {}
    })

    expect(doesSessionFileExist(dependencies, 'session-1')).toBe(true)
    expect(events).toEqual([
      ['project-dir', '/workspace/demo'],
      ['filesystem'],
      ['stat', '/config/projects/-workspace-demo/session-1.jsonl'],
    ])
  })

  test('maps missing and inaccessible files to false', () => {
    const events: unknown[] = []
    const dependencies = createDependencies(events, path => {
      events.push(['stat', path])
      throw new Error('inaccessible')
    })

    expect(doesSessionFileExist(dependencies, 'session-2')).toBe(false)
    expect(events).toEqual([
      ['project-dir', '/workspace/demo'],
      ['filesystem'],
      ['stat', '/config/projects/-workspace-demo/session-2.jsonl'],
    ])
  })

  test('leaves filesystem provider failures visible', () => {
    const dependencies: SessionFileExistenceDependencies = {
      getOriginalCwd: () => '/workspace/demo',
      getProjectDir: () => '/config/projects/-workspace-demo',
      getFileSystem: () => {
        throw new Error('filesystem provider unavailable')
      },
    }

    expect(() => doesSessionFileExist(dependencies, 'session-3')).toThrow(
      'filesystem provider unavailable',
    )
  })
})
