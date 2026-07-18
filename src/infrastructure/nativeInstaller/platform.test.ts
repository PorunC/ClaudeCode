import { describe, expect, test } from 'bun:test'
import { getBinaryName, getPlatform } from './platform.js'

describe('native installer platform infrastructure', () => {
  test('reads runtime platform capabilities through explicit dependencies', () => {
    expect(
      getPlatform({
        getOs: () => 'linux',
        getArchitecture: () => 'arm64',
        isMuslEnvironment: () => true,
        reportUnsupportedArchitecture: () => {
          throw new Error('unsupported architecture reporter should not run')
        },
      }),
    ).toBe('linux-arm64-musl')
  })

  test('reports and rejects unsupported architectures', () => {
    const reported: string[] = []

    expect(() =>
      getPlatform({
        getOs: () => 'linux',
        getArchitecture: () => 'ia32',
        isMuslEnvironment: () => false,
        reportUnsupportedArchitecture: architecture =>
          reported.push(architecture),
      }),
    ).toThrow('Unsupported architecture: ia32')
    expect(reported).toEqual(['ia32'])
  })

  test('does not probe musl outside Linux', () => {
    expect(
      getPlatform({
        getOs: () => 'darwin',
        getArchitecture: () => 'arm64',
        isMuslEnvironment: () => {
          throw new Error('musl probing should not run outside Linux')
        },
        reportUnsupportedArchitecture: () => {
          throw new Error('unsupported architecture reporter should not run')
        },
      }),
    ).toBe('darwin-arm64')
  })

  test('exposes the established binary naming rule', () => {
    expect(getBinaryName('win32-arm64')).toBe('claude.exe')
    expect(getBinaryName('linux-x64')).toBe('claude')
  })
})
