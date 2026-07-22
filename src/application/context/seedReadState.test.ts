import { describe, expect, test } from 'bun:test'
import {
  seedReadState,
  type SeedReadStateDependencies,
} from './seedReadState.js'

function createDependencies(input?: {
  trace?: string[]
  diskMtime?: number
  content?: string
  failureAt?: 'normalize' | 'mtime' | 'content' | 'store'
}): SeedReadStateDependencies {
  const trace = input?.trace ?? []
  return {
    normalizePath: path => {
      trace.push(`normalize:${path}`)
      if (input?.failureAt === 'normalize') throw new Error('normalize failed')
      return `/workspace/${path}`
    },
    readMtime: async path => {
      trace.push(`mtime:${path}`)
      if (input?.failureAt === 'mtime') throw new Error('stat failed')
      return input?.diskMtime ?? 1000.9
    },
    readContent: async path => {
      trace.push(`content:${path}`)
      if (input?.failureAt === 'content') throw new Error('read failed')
      return input?.content ?? '\ufeffone\r\ntwo'
    },
    storeSeed: (path, seed) => {
      trace.push(`store:${path}:${JSON.stringify(seed)}`)
      if (input?.failureAt === 'store') throw new Error('store failed')
    },
  }
}

describe('seed read state Application flow', () => {
  test('normalizes, validates, reads, and stores in the established order', async () => {
    const trace: string[] = []
    await seedReadState(
      { path: 'file.txt', observedMtime: 1000 },
      createDependencies({ trace }),
    )

    expect(trace).toEqual([
      'normalize:file.txt',
      'mtime:/workspace/file.txt',
      'content:/workspace/file.txt',
      'store:/workspace/file.txt:{"content":"one\\ntwo","timestamp":1000}',
    ])
  })

  test('skips content reads and cache writes when disk is newer', async () => {
    const trace: string[] = []
    await seedReadState(
      { path: 'file.txt', observedMtime: 1000 },
      createDependencies({ trace, diskMtime: 1001 }),
    )

    expect(trace).toEqual([
      'normalize:file.txt',
      'mtime:/workspace/file.txt',
    ])
  })

  test('silently degrades each dependency failure without later effects', async () => {
    const expectedTrace = {
      normalize: ['normalize:file.txt'],
      mtime: ['normalize:file.txt', 'mtime:/workspace/file.txt'],
      content: [
        'normalize:file.txt',
        'mtime:/workspace/file.txt',
        'content:/workspace/file.txt',
      ],
      store: [
        'normalize:file.txt',
        'mtime:/workspace/file.txt',
        'content:/workspace/file.txt',
        'store:/workspace/file.txt:{"content":"one\\ntwo","timestamp":1000}',
      ],
    } as const

    for (const failureAt of Object.keys(expectedTrace) as Array<
      keyof typeof expectedTrace
    >) {
      const trace: string[] = []
      await expect(
        seedReadState(
          { path: 'file.txt', observedMtime: 1000 },
          createDependencies({ trace, failureAt }),
        ),
      ).resolves.toBeUndefined()

      expect(trace).toEqual(expectedTrace[failureAt])
    }
  })

  test('passes the normalized path consistently to every side-effect port', async () => {
    const trace: string[] = []
    await seedReadState(
      { path: '~/file.txt', observedMtime: 2000 },
      createDependencies({ trace, diskMtime: 1999.5, content: '' }),
    )

    expect(trace).toEqual([
      'normalize:~/file.txt',
      'mtime:/workspace/~/file.txt',
      'content:/workspace/~/file.txt',
      'store:/workspace/~/file.txt:{"content":"","timestamp":1999}',
    ])
  })

  test('depends only on Domain policy and injected ports', async () => {
    const source = await Bun.file(
      new URL('./seedReadState.ts', import.meta.url),
    ).text()

    expect(source).toContain('../../domain/files/readStateSeed.js')
    expect(source).not.toContain('infrastructure/')
    expect(source).not.toContain('cli/')
    expect(source).not.toContain('fs/')
    expect(source).not.toContain('fs/promises')
    expect(source).not.toContain('Bun.')
    expect(source).not.toContain('process.')
  })
})
