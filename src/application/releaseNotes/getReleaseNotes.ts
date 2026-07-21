export type ReleaseNotes = Array<[string, string[]]>

export type ReleaseNotesResult =
  | Readonly<{ type: 'notes'; notes: ReleaseNotes }>
  | Readonly<{ type: 'link'; url: string }>

export type GetReleaseNotesUseCase = () => Promise<ReleaseNotesResult>

export type GetReleaseNotesDependencies = Readonly<{
  createTimeout(delayMs: number): Promise<void>
  refresh(): Promise<void>
  read(): Promise<ReleaseNotes>
  changelogUrl: string
}>

/** Prefer a quick refresh, then fall back to cached notes or the public URL. */
export function createGetReleaseNotesUseCase(
  dependencies: GetReleaseNotesDependencies,
): GetReleaseNotesUseCase {
  return async () => {
    let freshNotes: ReleaseNotes = []

    try {
      const timeout = dependencies.createTimeout(500)
      await Promise.race([dependencies.refresh(), timeout])
      freshNotes = await dependencies.read()
    } catch {
      // Refresh, timeout, and first-read failures all use the cached path.
    }

    if (freshNotes.length > 0) {
      return { type: 'notes', notes: freshNotes }
    }

    const cachedNotes = await dependencies.read()
    return cachedNotes.length > 0
      ? { type: 'notes', notes: cachedNotes }
      : { type: 'link', url: dependencies.changelogUrl }
  }
}
