import { createGetReleaseNotesUseCase } from '../application/releaseNotes/getReleaseNotes.js'
import { changelogRepository } from '../infrastructure/releaseNotes/changelogRepository.js'
import { createReleaseNotesTimeout } from '../infrastructure/releaseNotes/releaseNotesTimeout.js'
import { runReleaseNotesCommand } from '../presentation/commands/releaseNotes.js'

const getReleaseNotes = createGetReleaseNotesUseCase({
  createTimeout: createReleaseNotesTimeout,
  refresh: changelogRepository.refresh,
  read: changelogRepository.read,
  changelogUrl: changelogRepository.changelogUrl,
})

/** Production local-command binding for release-note retrieval and output. */
export const call = () => runReleaseNotesCommand(getReleaseNotes)
