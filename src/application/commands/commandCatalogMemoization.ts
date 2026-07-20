export type CommandCatalogCacheSlot =
  | 'loadAllCommands'
  | 'getSkillToolCommands'
  | 'getSlashCommandToolSkills'

export type CommandCatalogLoader<Result> = (cwd: string) => Promise<Result>

export type MemoizedCommandCatalogLoader<Result> =
  CommandCatalogLoader<Result> & {
    cache: Map<string, Promise<Result>>
  }

export type CommandCatalogMemoization = {
  memoize<Result>(
    slot: CommandCatalogCacheSlot,
    loader: CommandCatalogLoader<Result>,
  ): MemoizedCommandCatalogLoader<Result>
  clear(): void
}

export function createCommandCatalogMemoization(): CommandCatalogMemoization {
  const caches: Record<
    CommandCatalogCacheSlot,
    Map<string, Promise<unknown>>
  > = {
    loadAllCommands: new Map(),
    getSkillToolCommands: new Map(),
    getSlashCommandToolSkills: new Map(),
  }

  return Object.freeze({
    memoize<Result>(
      slot: CommandCatalogCacheSlot,
      loader: CommandCatalogLoader<Result>,
    ): MemoizedCommandCatalogLoader<Result> {
      const cache = caches[slot] as Map<string, Promise<Result>>
      const memoized = ((cwd: string) => {
        if (cache.has(cwd)) return cache.get(cwd)!
        const result = loader(cwd)
        cache.set(cwd, result)
        return result
      }) as MemoizedCommandCatalogLoader<Result>
      memoized.cache = cache
      return memoized
    },
    clear(): void {
      for (const cache of Object.values(caches)) cache.clear()
    },
  })
}
