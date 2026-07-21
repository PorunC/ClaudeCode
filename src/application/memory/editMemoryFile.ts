export type MemoryEditorEnvironment =
  | Readonly<{ source: 'default'; value: '' }>
  | Readonly<{ source: '$VISUAL' | '$EDITOR'; value: string }>

export type MemoryEditResult =
  | Readonly<{
      kind: 'opened'
      displayPath: string
      editor: MemoryEditorEnvironment
    }>
  | Readonly<{ kind: 'failed'; error: unknown }>

export type MemoryEditComplete = (result: MemoryEditResult) => void

export type MemoryEditorUseCase = Readonly<{
  prepare(): Promise<void>
  open(memoryPath: string, complete: MemoryEditComplete): Promise<void>
}>

export type MemoryEditorDependencies = Readonly<{
  clearMemoryFileCaches(): void
  primeMemoryFiles(): Promise<unknown>
  getConfigHomeDirectory(): string
  ensureDirectory(path: string): Promise<void>
  ensureFile(path: string): Promise<void>
  editFile(path: string): void | Promise<void>
  getEditorEnvironment(): MemoryEditorEnvironment
  getDisplayPath(path: string): string
  logError(error: unknown): void
}>

/** Coordinate memory file preparation and editing through explicit ports. */
export function createMemoryEditorUseCase(
  dependencies: MemoryEditorDependencies,
): MemoryEditorUseCase {
  return {
    async prepare() {
      dependencies.clearMemoryFileCaches()
      await dependencies.primeMemoryFiles()
    },

    async open(memoryPath, complete) {
      try {
        if (memoryPath.includes(dependencies.getConfigHomeDirectory())) {
          await dependencies.ensureDirectory(
            dependencies.getConfigHomeDirectory(),
          )
        }
        await dependencies.ensureFile(memoryPath)
        await dependencies.editFile(memoryPath)
        const editor = dependencies.getEditorEnvironment()
        const displayPath = dependencies.getDisplayPath(memoryPath)
        complete({ kind: 'opened', displayPath, editor })
      } catch (error) {
        dependencies.logError(error)
        complete({ kind: 'failed', error })
      }
    },
  }
}
