export type GenerateAndPersistSessionTitleInput = {
  description: string
  signal: AbortSignal
  persist: boolean
}

export type GenerateAndPersistSessionTitleDependencies = {
  generateTitle(
    description: string,
    signal: AbortSignal,
  ): Promise<string | null>
  persistTitle(title: string): void
  reportPersistenceFailure(error: unknown): void
}

export type GenerateAndPersistSessionTitleUseCase = (
  input: GenerateAndPersistSessionTitleInput,
) => Promise<string | null>

/** Generate a title and optionally persist it without failing the request on write errors. */
export async function generateAndPersistSessionTitle(
  dependencies: GenerateAndPersistSessionTitleDependencies,
  input: GenerateAndPersistSessionTitleInput,
): Promise<string | null> {
  const title = await dependencies.generateTitle(
    input.description,
    input.signal,
  )
  if (title && input.persist) {
    try {
      dependencies.persistTitle(title)
    } catch (error) {
      dependencies.reportPersistenceFailure(error)
    }
  }
  return title
}
