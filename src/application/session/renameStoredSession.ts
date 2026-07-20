export type StoredSessionTitleTarget = {
  sessionId?: string
  transcriptPath?: string
}

export type RenameStoredSessionInput = StoredSessionTitleTarget & {
  requestedTitle: string
}

export type RenameStoredSessionDependencies = {
  persistTitle(
    target: StoredSessionTitleTarget & { sessionId: string },
    title: string,
  ): Promise<void>
}

export type RenameStoredSessionResult =
  | { kind: 'skipped' }
  | { kind: 'renamed'; title: string }

export type RenameStoredSessionUseCase = (
  input: RenameStoredSessionInput,
) => Promise<RenameStoredSessionResult>

/** Rename a stored session without coupling the list UI to transcript writes. */
export async function renameStoredSession(
  dependencies: RenameStoredSessionDependencies,
  input: RenameStoredSessionInput,
): Promise<RenameStoredSessionResult> {
  const title = input.requestedTitle.trim()
  if (!input.sessionId || !title) return { kind: 'skipped' }

  await dependencies.persistTitle(
    {
      sessionId: input.sessionId,
      transcriptPath: input.transcriptPath,
    },
    title,
  )
  return { kind: 'renamed', title }
}
