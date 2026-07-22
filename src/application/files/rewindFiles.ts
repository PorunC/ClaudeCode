export type RewindFilesResult = Readonly<{
  canRewind: boolean
  error?: string
  filesChanged?: string[]
  insertions?: number
  deletions?: number
}>

export type RewindFilesDependencies<State> = Readonly<{
  isEnabled(): boolean
  getFileHistoryState(): State
  canRestore(state: State, userMessageId: string): boolean
  getDiffStats(
    state: State,
    userMessageId: string,
  ): Promise<
    | {
        filesChanged?: string[]
        insertions: number
        deletions: number
      }
    | undefined
  >
  rewind(userMessageId: string): Promise<void>
  getErrorMessage(error: unknown): string
}>

export type RewindFilesRequest = Readonly<{
  userMessageId: string
  dryRun: boolean
}>

/** Apply file-rewind policy and coordinate the injected file-history ports. */
export async function rewindFiles<State>(
  request: RewindFilesRequest,
  dependencies: RewindFilesDependencies<State>,
): Promise<RewindFilesResult> {
  if (!dependencies.isEnabled()) {
    return { canRewind: false, error: 'File rewinding is not enabled.' }
  }

  const state = dependencies.getFileHistoryState()
  if (!dependencies.canRestore(state, request.userMessageId)) {
    return {
      canRewind: false,
      error: 'No file checkpoint found for this message.',
    }
  }

  if (request.dryRun) {
    const diffStats = await dependencies.getDiffStats(
      state,
      request.userMessageId,
    )
    return {
      canRewind: true,
      filesChanged: diffStats?.filesChanged,
      insertions: diffStats?.insertions,
      deletions: diffStats?.deletions,
    }
  }

  try {
    await dependencies.rewind(request.userMessageId)
  } catch (error) {
    return {
      canRewind: false,
      error: `Failed to rewind: ${dependencies.getErrorMessage(error)}`,
    }
  }

  return { canRewind: true }
}
