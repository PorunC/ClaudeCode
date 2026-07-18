import { describe, expect, test } from 'bun:test'
import {
  getNativeInstallerBinaryName,
  getNativeInstallerPlatform,
} from './platform.js'

describe('native installer platform rules', () => {
  test('combines supported operating systems and architectures', () => {
    expect(
      getNativeInstallerPlatform({
        os: 'darwin',
        architecture: 'arm64',
        isMusl: false,
      }),
    ).toBe('darwin-arm64')
    expect(
      getNativeInstallerPlatform({
        os: 'win32',
        architecture: 'x64',
        isMusl: false,
      }),
    ).toBe('win32-x64')
  })

  test('adds the musl suffix only for Linux', () => {
    expect(
      getNativeInstallerPlatform({
        os: 'linux',
        architecture: 'x64',
        isMusl: true,
      }),
    ).toBe('linux-x64-musl')
    expect(
      getNativeInstallerPlatform({
        os: 'darwin',
        architecture: 'x64',
        isMusl: true,
      }),
    ).toBe('darwin-x64')
  })

  test('uses the Windows executable suffix only for Windows platforms', () => {
    expect(getNativeInstallerBinaryName('win32-x64')).toBe('claude.exe')
    expect(getNativeInstallerBinaryName('linux-arm64')).toBe('claude')
    expect(getNativeInstallerBinaryName('darwin-arm64')).toBe('claude')
  })
})
