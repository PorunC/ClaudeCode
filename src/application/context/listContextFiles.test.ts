import { describe, expect, test } from 'bun:test'
import { createListContextFilesUseCase } from './listContextFiles.js'

describe('list context files application flow', () => {
  test('does not inspect cache or cwd adapters when cache is unavailable', () => {
    let called = false
    const listFiles = createListContextFilesUseCase<unknown>({
      listCachedFiles: () => {
        called = true
        return []
      },
      toRelativePath: () => {
        called = true
        return ''
      },
    })

    expect(listFiles(undefined)).toEqual([])
    expect(called).toBe(false)
  })

  test('does not read cwd when the cache contains no files', () => {
    let relativeCalls = 0
    const cache = { files: [] as string[] }
    const listFiles = createListContextFilesUseCase<typeof cache>({
      listCachedFiles: value => value.files,
      toRelativePath: () => {
        relativeCalls++
        return ''
      },
    })

    expect(listFiles(cache)).toEqual([])
    expect(relativeCalls).toBe(0)
  })

  test('preserves cache order and resolves each file through the live adapter', () => {
    const events: unknown[] = []
    const cache = { files: ['/one/a.ts', '/two/b.ts'] }
    const listFiles = createListContextFilesUseCase<typeof cache>({
      listCachedFiles: value => {
        events.push('cache')
        return value.files
      },
      toRelativePath: file => {
        events.push(['relative', file])
        return file.slice(1)
      },
    })

    expect(listFiles(cache)).toEqual(['one/a.ts', 'two/b.ts'])
    expect(events).toEqual([
      'cache',
      ['relative', '/one/a.ts'],
      ['relative', '/two/b.ts'],
    ])
  })
})
