import { describe, expect, test } from 'bun:test'
import { createLoadOutputStyleCatalogUseCase } from './loadOutputStyleCatalog.js'

describe('output style catalog loading application flow', () => {
  test('loads the catalog for the current working directory', async () => {
    const events: string[] = []
    const catalog = { default: null, Custom: { name: 'Custom' } }
    const loadCatalog = createLoadOutputStyleCatalogUseCase({
      getWorkingDirectory: () => {
        events.push('cwd')
        return '/workspace'
      },
      loadForDirectory: async workingDirectory => {
        events.push(`load:${workingDirectory}`)
        return catalog
      },
      builtInCatalog: { default: null },
    })

    expect(await loadCatalog()).toBe(catalog)
    expect(events).toEqual(['cwd', 'load:/workspace'])
  })

  test('returns the original built-in catalog when loading fails', async () => {
    const fallback = { default: null }
    const failure = new Error('style read failed')
    const loadCatalog = createLoadOutputStyleCatalogUseCase({
      getWorkingDirectory: () => '/workspace',
      loadForDirectory: async () => {
        throw failure
      },
      builtInCatalog: fallback,
    })

    expect(await loadCatalog()).toBe(fallback)
  })

  test('does not mask working-directory failures', async () => {
    const failure = new Error('cwd unavailable')
    let loadCalled = false
    const loadCatalog = createLoadOutputStyleCatalogUseCase({
      getWorkingDirectory: () => {
        throw failure
      },
      loadForDirectory: async () => {
        loadCalled = true
        return {}
      },
      builtInCatalog: {},
    })

    await expect(loadCatalog()).rejects.toBe(failure)
    expect(loadCalled).toBe(false)
  })
})
