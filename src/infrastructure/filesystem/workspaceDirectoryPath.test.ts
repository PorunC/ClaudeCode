import { describe, expect, test } from 'bun:test'
import {
  inspectWorkspaceDirectoryPath,
  resolveWorkspaceDirectoryPath,
} from './workspaceDirectoryPath.js'

describe('workspace directory path adapter', () => {
  test('expands before resolving so trailing separators use one storage key', () => {
    const events: unknown[] = []
    expect(
      resolveWorkspaceDirectoryPath('~/project/', {
        expandPath: path => {
          events.push(['expand', path])
          return '/home/user/project/'
        },
        resolvePath: path => {
          events.push(['resolve', path])
          return '/home/user/project'
        },
      }),
    ).toBe('/home/user/project')
    expect(events).toEqual([
      ['expand', '~/project/'],
      ['resolve', '/home/user/project/'],
    ])
  })

  test('distinguishes directories from files with one stat call', async () => {
    let calls = 0
    expect(
      await inspectWorkspaceDirectoryPath('/directory', async () => {
        calls++
        return { isDirectory: () => true }
      }),
    ).toBe('directory')
    expect(
      await inspectWorkspaceDirectoryPath('/file', async () => {
        calls++
        return { isDirectory: () => false }
      }),
    ).toBe('notADirectory')
    expect(calls).toBe(2)
  })

  test('preserves historical not-found errno handling', async () => {
    for (const code of ['ENOENT', 'ENOTDIR', 'EACCES', 'EPERM']) {
      expect(
        await inspectWorkspaceDirectoryPath('/candidate', async () => {
          throw Object.assign(new Error(code), { code })
        }),
      ).toBe('notFound')
    }
  })

  test('rethrows unexpected filesystem failures', async () => {
    const error = Object.assign(new Error('descriptor exhausted'), {
      code: 'EMFILE',
    })
    await expect(
      inspectWorkspaceDirectoryPath('/candidate', async () => {
        throw error
      }),
    ).rejects.toBe(error)
  })
})
