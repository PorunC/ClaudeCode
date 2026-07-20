export type ListContextFilesUseCase<Cache> = (
  cache: Cache | undefined,
) => string[]

export type ListContextFilesDependencies<Cache> = Readonly<{
  listCachedFiles(cache: Cache): readonly string[]
  toRelativePath(file: string): string
}>

/** Project cached file paths for display without owning cache or cwd state. */
export function createListContextFilesUseCase<Cache>(
  dependencies: ListContextFilesDependencies<Cache>,
): ListContextFilesUseCase<Cache> {
  return cache => {
    if (!cache) return []
    return dependencies
      .listCachedFiles(cache)
      .map(file => dependencies.toRelativePath(file))
  }
}
