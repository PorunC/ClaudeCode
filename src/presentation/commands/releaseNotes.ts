import {
  type GetReleaseNotesUseCase,
  type ReleaseNotes,
  type ReleaseNotesResult,
} from '../../application/releaseNotes/getReleaseNotes.js'
import type { LocalCommandResult } from '../../types/command.js'

export function formatReleaseNotes(notes: ReleaseNotes): string {
  return notes
    .map(([version, notes]) => {
      const header = `Version ${version}:`
      const bulletPoints = notes.map(note => `· ${note}`).join('\n')
      return `${header}\n${bulletPoints}`
    })
    .join('\n\n')
}

export function formatReleaseNotesResult(
  result: ReleaseNotesResult,
): LocalCommandResult {
  return result.type === 'notes'
    ? { type: 'text', value: formatReleaseNotes(result.notes) }
    : {
        type: 'text',
        value: `See the full changelog at: ${result.url}`,
      }
}

/** Invoke the release-notes use case and format its terminal result. */
export async function runReleaseNotesCommand(
  getReleaseNotes: GetReleaseNotesUseCase,
): Promise<LocalCommandResult> {
  return formatReleaseNotesResult(await getReleaseNotes())
}
