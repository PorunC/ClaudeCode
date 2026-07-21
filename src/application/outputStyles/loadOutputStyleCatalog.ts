export type OutputStyleCatalogLoaderDependencies<Catalog> = Readonly<{
  getWorkingDirectory(): string
  loadForDirectory(workingDirectory: string): Promise<Catalog>
  builtInCatalog: Catalog
}>

export type LoadOutputStyleCatalog<Catalog> = () => Promise<Catalog>

/** Load directory-aware output styles with the established built-in fallback. */
export function createLoadOutputStyleCatalogUseCase<Catalog>(
  dependencies: OutputStyleCatalogLoaderDependencies<Catalog>,
): LoadOutputStyleCatalog<Catalog> {
  return async () => {
    const workingDirectory = dependencies.getWorkingDirectory()
    try {
      return await dependencies.loadForDirectory(workingDirectory)
    } catch {
      return dependencies.builtInCatalog
    }
  }
}
