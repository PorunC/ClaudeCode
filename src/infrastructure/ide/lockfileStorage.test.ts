import { describe, expect, test } from 'bun:test'
import type { Dirent, Stats } from 'fs'
import { join, resolve } from 'path'
import type { FsOperations } from '../filesystem/fsProvider.js'
import {
  getIdeLockfilesPaths,
  getSortedIdeLockfiles,
  readIdeLockfile,
  type IdeLockfileStorageDependencies,
} from './lockfileStorage.js'

type StorageFs = Pick<FsOperations, 'readFile' | 'readdir' | 'stat'>

function dirent(
  name: string,
  kind: 'directory' | 'file' | 'symlink' = 'file',
): Dirent {
  return {
    name,
    isDirectory: () => kind === 'directory',
    isSymbolicLink: () => kind === 'symlink',
  } as Dirent
}

function createDependencies(
  overrides: Partial<IdeLockfileStorageDependencies> = {},
): IdeLockfileStorageDependencies {
  const fs: StorageFs = {
    readFile: async () => {
      throw new Error('unexpected readFile')
    },
    readdir: async () => [],
    stat: async () => ({ mtime: new Date(0) }) as Stats,
  }

  return {
    getFs: () => fs,
    getConfigHomeDir: () => '/config',
    getPlatform: () => 'linux',
    getWindowsUserProfile: async () => undefined,
    convertWindowsPath: path => path,
    parseJson: JSON.parse,
    isFsInaccessible: (
      error,
    ): error is NodeJS.ErrnoException =>
      ['ENOENT', 'EACCES', 'ENOTDIR'].includes(
        (error as NodeJS.ErrnoException).code ?? '',
      ),
    logError: () => {},
    logDebug: () => {},
    ...overrides,
  }
}

describe('IDE lockfile storage', () => {
  test('reads every field from the JSON lockfile format', async () => {
    const path = join('/locks', '4321.lock')
    const dependencies = createDependencies({
      getFs: () => ({
        readFile: async () =>
          JSON.stringify({
            workspaceFolders: ['/workspace'],
            pid: 123,
            ideName: 'Cursor',
            transport: 'ws',
            runningInWindows: true,
            authToken: 'secret',
          }),
        readdir: async () => [],
        stat: async () => ({ mtime: new Date(0) }) as Stats,
      }),
    })

    expect(await readIdeLockfile(path, dependencies)).toEqual({
      workspaceFolders: ['/workspace'],
      port: 4321,
      pid: 123,
      ideName: 'Cursor',
      useWebSocket: true,
      runningInWindows: true,
      authToken: 'secret',
    })
  })

  test('preserves the historical newline-delimited format', async () => {
    const dependencies = createDependencies({
      getFs: () => ({
        readFile: async () => ' /one \n/two\n',
        readdir: async () => [],
        stat: async () => ({ mtime: new Date(0) }) as Stats,
      }),
      parseJson: () => {
        throw new Error('legacy format')
      },
    })

    expect(
      await readIdeLockfile(join('/locks', '99.lock'), dependencies),
    ).toEqual({
      workspaceFolders: ['/one', '/two', ''],
      port: 99,
      pid: undefined,
      ideName: undefined,
      useWebSocket: false,
      runningInWindows: false,
      authToken: undefined,
    })
  })

  test('returns null and logs read failures', async () => {
    const error = new Error('unreadable')
    const logged: unknown[] = []
    const dependencies = createDependencies({
      getFs: () => ({
        readFile: async () => {
          throw error
        },
        readdir: async () => [],
        stat: async () => ({ mtime: new Date(0) }) as Stats,
      }),
      logError: value => logged.push(value),
    })

    expect(
      await readIdeLockfile(join('/locks', '1.lock'), dependencies),
    ).toBeNull()
    expect(logged).toEqual([error])
  })

  test('returns only the native directory outside WSL', async () => {
    const dependencies = createDependencies({
      getConfigHomeDir: () => '/home/me/.claude',
      getWindowsUserProfile: async () => {
        throw new Error('Windows profile should not be read')
      },
    })

    expect(await getIdeLockfilesPaths(dependencies)).toEqual([
      join('/home/me/.claude', 'ide'),
    ])
  })

  test('adds WSL profile and eligible Windows user directories', async () => {
    const dependencies = createDependencies({
      getPlatform: () => 'wsl',
      getWindowsUserProfile: async () => 'C:\\Users\\Current',
      convertWindowsPath: () => '/mnt/c/Users/Current',
      getFs: () => ({
        readFile: async () => '',
        readdir: async () => [
          dirent('Public', 'directory'),
          dirent('Default User', 'symlink'),
          dirent('desktop.ini'),
          dirent('Alice', 'directory'),
          dirent('Linked', 'symlink'),
        ],
        stat: async () => ({ mtime: new Date(0) }) as Stats,
      }),
    })

    expect(await getIdeLockfilesPaths(dependencies)).toEqual([
      join('/config', 'ide'),
      resolve('/mnt/c/Users/Current', '.claude', 'ide'),
      join('/mnt/c/Users', 'Alice', '.claude', 'ide'),
      join('/mnt/c/Users', 'Linked', '.claude', 'ide'),
    ])
  })

  test('logs inaccessible WSL enumeration as debug information', async () => {
    const debug: string[] = []
    const errors: unknown[] = []
    const inaccessible = Object.assign(new Error('denied'), {
      code: 'EACCES',
    })
    const dependencies = createDependencies({
      getPlatform: () => 'wsl',
      getFs: () => ({
        readFile: async () => '',
        readdir: async () => {
          throw inaccessible
        },
        stat: async () => ({ mtime: new Date(0) }) as Stats,
      }),
      logDebug: message => debug.push(message),
      logError: error => errors.push(error),
    })

    expect(await getIdeLockfilesPaths(dependencies)).toEqual([
      join('/config', 'ide'),
    ])
    expect(debug).toEqual([
      'WSL IDE lockfile path detection failed (EACCES): denied',
    ])
    expect(errors).toEqual([])
  })

  test('filters, stats, and sorts lockfiles by newest modification time', async () => {
    const logged: unknown[] = []
    const dependencies = createDependencies({
      getFs: () => ({
        readFile: async () => '',
        readdir: async () => [
          dirent('old.lock'),
          dirent('notes.txt'),
          dirent('missing.lock'),
          dirent('new.lock'),
        ],
        stat: async path => {
          if (path.endsWith('missing.lock')) throw new Error('gone')
          return {
            mtime: new Date(path.endsWith('new.lock') ? 200 : 100),
          } as Stats
        },
      }),
      logError: error => logged.push(error),
    })

    expect(await getSortedIdeLockfiles(dependencies)).toEqual([
      join('/config', 'ide', 'new.lock'),
      join('/config', 'ide', 'old.lock'),
    ])
    expect(logged).toEqual([])
  })
})
