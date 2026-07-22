import {
  createReadStateSeed,
  shouldSeedReadState,
  type ReadStateSeed,
} from '../../domain/files/readStateSeed.js'

export type SeedReadStateDependencies = {
  normalizePath(path: string): string
  readMtime(path: string): Promise<number>
  readContent(path: string): Promise<string>
  storeSeed(path: string, seed: ReadStateSeed): void
}

/** Seed one client-observed Read, silently skipping stale or unreadable files. */
export async function seedReadState(
  input: { path: string; observedMtime: number },
  dependencies: SeedReadStateDependencies,
): Promise<void> {
  try {
    const normalizedPath = dependencies.normalizePath(input.path)
    const diskMtimeMs = await dependencies.readMtime(normalizedPath)
    if (!shouldSeedReadState(diskMtimeMs, input.observedMtime)) return

    const rawContent = await dependencies.readContent(normalizedPath)
    dependencies.storeSeed(
      normalizedPath,
      createReadStateSeed(rawContent, diskMtimeMs),
    )
  } catch {
    // Missing or inaccessible files preserve the successful control response.
  }
}
