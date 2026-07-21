import { expect, test } from 'bun:test'
import { createReleaseNotesTimeout } from './releaseNotesTimeout.js'

test('release-notes timeout rejects with the historical error', async () => {
  await expect(createReleaseNotesTimeout(1)).rejects.toThrow('Timeout')
})
