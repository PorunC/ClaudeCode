import type { ReleaseNotes } from '../../application/releaseNotes/getReleaseNotes.js'
import {
  CHANGELOG_URL,
  fetchAndStoreChangelog,
  getAllReleaseNotes,
  getStoredChangelog,
} from '../../utils/releaseNotes.js'

/** Concrete network/cache adapter for release-note retrieval. */
export const changelogRepository = {
  changelogUrl: CHANGELOG_URL,
  refresh: fetchAndStoreChangelog,
  async read(): Promise<ReleaseNotes> {
    return getAllReleaseNotes(await getStoredChangelog())
  },
}
