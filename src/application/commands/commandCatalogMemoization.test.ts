import { describe, expect, test } from 'bun:test'
import { createCommandCatalogMemoization } from './commandCatalogMemoization.js'

describe('command catalog memoization', () => {
  test('reuses the exact promise for each cwd', async () => {
    const memoization = createCommandCatalogMemoization()
    let loads = 0
    const load = memoization.memoize('loadAllCommands', async cwd => {
      loads += 1
      return `${cwd}:${loads}`
    })

    const first = load('/repo')
    expect(load('/repo')).toBe(first)
    expect(await first).toBe('/repo:1')
    expect(await load('/other')).toBe('/other:2')
    expect(loads).toBe(2)
  })

  test('keeps slots independent and clears every registered cwd', async () => {
    const memoization = createCommandCatalogMemoization()
    let skillToolLoads = 0
    let slashToolLoads = 0
    const loadSkillTools = memoization.memoize(
      'getSkillToolCommands',
      async () => ++skillToolLoads,
    )
    const loadSlashTools = memoization.memoize(
      'getSlashCommandToolSkills',
      async () => ++slashToolLoads,
    )

    expect(await loadSkillTools('/repo')).toBe(1)
    expect(await loadSlashTools('/repo')).toBe(1)
    expect(await loadSkillTools('/repo')).toBe(1)
    expect(await loadSlashTools('/repo')).toBe(1)

    memoization.clear()

    expect(loadSkillTools.cache.size).toBe(0)
    expect(loadSlashTools.cache.size).toBe(0)
    expect(await loadSkillTools('/repo')).toBe(2)
    expect(await loadSlashTools('/repo')).toBe(2)
  })

  test('retains per-loader Map cache compatibility', async () => {
    const memoization = createCommandCatalogMemoization()
    let loads = 0
    const load = memoization.memoize('loadAllCommands', async () => ++loads)

    expect(await load('/repo')).toBe(1)
    load.cache.clear()
    expect(await load('/repo')).toBe(2)
  })
})
