import { describe, expect, test } from 'bun:test'
import { toPosixPermissionPath } from './permissionPath.js'

describe('permission path infrastructure adapter', () => {
  test('converts Windows paths with the injected adapter', () => {
    expect(
      toPosixPermissionPath('C:\\Users\\claude', {
        getPlatform: () => 'windows',
        windowsPathToPosixPath: path => `converted:${path}`,
      }),
    ).toBe('converted:C:\\Users\\claude')
  })

  test('preserves paths on non-Windows platforms', () => {
    for (const platform of ['macos', 'wsl', 'linux', 'unknown'] as const) {
      expect(
        toPosixPermissionPath('/workspace/project', {
          getPlatform: () => platform,
          windowsPathToPosixPath: () => {
            throw new Error('Windows conversion should not run')
          },
        }),
      ).toBe('/workspace/project')
    }
  })
})
