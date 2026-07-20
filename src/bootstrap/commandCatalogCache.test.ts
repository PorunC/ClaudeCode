import { describe, expect, test } from 'bun:test'
import { createCommandCatalogMemoization } from '../application/commands/commandCatalogMemoization.js'
import {
  clearCommandMemoizationCaches,
  clearCommandsCache,
  createCommandCatalogCacheRuntime,
} from './commandCatalogCache.js'

describe('command catalog cache composition', () => {
  test('preserves cache invalidation order and memo-only clearing', async () => {
    const calls: string[] = []
    const runtime = createCommandCatalogCacheRuntime({
      memoization: createCommandCatalogMemoization(),
      clearSkillIndex() {
        calls.push('skill-index')
      },
      clearPluginCommands() {
        calls.push('plugin-commands')
      },
      clearPluginSkills() {
        calls.push('plugin-skills')
      },
      clearSkills() {
        calls.push('skills')
      },
    })
    let loads = 0
    const load = runtime.memoizeCommandCatalogLoader(
      'loadAllCommands',
      async () => ++loads,
    )
    await load('/repo')

    runtime.clearCommandMemoizationCaches()

    expect(load.cache.size).toBe(0)
    expect(calls).toEqual(['skill-index'])
    await load('/repo')
    runtime.clearCommandsCache()
    expect(calls).toEqual([
      'skill-index',
      'skill-index',
      'plugin-commands',
      'plugin-skills',
      'skills',
    ])
    expect(await load('/repo')).toBe(3)
  })

  test('keeps the commands facade exports on the bootstrap runtime', async () => {
    const legacy = await import('../commands.js')

    expect(legacy.clearCommandMemoizationCaches).toBe(
      clearCommandMemoizationCaches,
    )
    expect(legacy.clearCommandsCache).toBe(clearCommandsCache)
  })

  test('keeps the experimental skill index gate in composition', async () => {
    const [composition, facade] = await Promise.all([
      Bun.file(import.meta.dir + '/commandCatalogCache.ts').text(),
      Bun.file(new URL('../commands.ts', import.meta.url)).text(),
    ])

    expect(composition).toContain("feature('EXPERIMENTAL_SKILL_SEARCH')")
    expect(composition).toContain(
      "require('../services/skillSearch/localSearch.js')",
    )
    expect(facade).not.toContain("feature('EXPERIMENTAL_SKILL_SEARCH')")
  })
})
