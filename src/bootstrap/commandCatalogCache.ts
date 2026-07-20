import { feature } from 'bun:bundle'
import {
  createCommandCatalogMemoization,
  type CommandCatalogMemoization,
} from '../application/commands/commandCatalogMemoization.js'
import { clearSkillCaches } from '../skills/loadSkillsDir.js'
import {
  clearPluginCommandCache,
  clearPluginSkillsCache,
} from '../utils/plugins/loadPluginCommands.js'

/* eslint-disable @typescript-eslint/no-require-imports */
const clearSkillIndexCache = feature('EXPERIMENTAL_SKILL_SEARCH')
  ? (
      require('../services/skillSearch/localSearch.js') as typeof import('../services/skillSearch/localSearch.js')
    ).clearSkillIndexCache
  : null
/* eslint-enable @typescript-eslint/no-require-imports */

export type CommandCatalogCacheDependencies = {
  memoization: CommandCatalogMemoization
  clearPluginCommands(): void
  clearPluginSkills(): void
  clearSkills(): void
  clearSkillIndex?(): void
}

export function createCommandCatalogCacheRuntime(
  dependencies: CommandCatalogCacheDependencies,
) {
  function clearCommandMemoizationCaches(): void {
    dependencies.memoization.clear()
    dependencies.clearSkillIndex?.()
  }

  function clearCommandsCache(): void {
    clearCommandMemoizationCaches()
    dependencies.clearPluginCommands()
    dependencies.clearPluginSkills()
    dependencies.clearSkills()
  }

  return Object.freeze({
    memoizeCommandCatalogLoader: dependencies.memoization.memoize,
    clearCommandMemoizationCaches,
    clearCommandsCache,
  })
}

const commandCatalogCacheRuntime = createCommandCatalogCacheRuntime({
  memoization: createCommandCatalogMemoization(),
  clearPluginCommands: clearPluginCommandCache,
  clearPluginSkills: clearPluginSkillsCache,
  clearSkills: clearSkillCaches,
  clearSkillIndex: clearSkillIndexCache ?? undefined,
})

export const {
  memoizeCommandCatalogLoader,
  clearCommandMemoizationCaches,
  clearCommandsCache,
} = commandCatalogCacheRuntime
