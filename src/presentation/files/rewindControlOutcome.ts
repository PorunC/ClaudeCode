import type { RewindFilesResult } from '../../application/files/rewindFiles.js'

export type RewindFilesControlOutcome =
  | { type: 'success'; response: RewindFilesResult }
  | { type: 'error'; message: string }

/** Project a rewind result into the established SDK control response branch. */
export function projectRewindFilesControlOutcome(
  result: RewindFilesResult,
  dryRun: boolean,
): RewindFilesControlOutcome {
  if (result.canRewind || dryRun) {
    return { type: 'success', response: result }
  }

  return {
    type: 'error',
    message: result.error ?? 'Unexpected error',
  }
}
