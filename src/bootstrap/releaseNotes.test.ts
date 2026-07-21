import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'fs'
import command from '../commands/release-notes/index.js'
import { call } from './releaseNotes.js'

describe('release-notes composition', () => {
  test('keeps network, cache, and timer access behind Infrastructure', () => {
    const application = readFileSync(
      new URL('../application/releaseNotes/getReleaseNotes.ts', import.meta.url),
      'utf8',
    )
    const repository = readFileSync(
      new URL('../infrastructure/releaseNotes/changelogRepository.ts', import.meta.url),
      'utf8',
    )
    const timeout = readFileSync(
      new URL('../infrastructure/releaseNotes/releaseNotesTimeout.ts', import.meta.url),
      'utf8',
    )
    const bootstrap = readFileSync(
      new URL('./releaseNotes.ts', import.meta.url),
      'utf8',
    )
    const presentation = readFileSync(
      new URL('../presentation/commands/releaseNotes.ts', import.meta.url),
      'utf8',
    )
    const facade = readFileSync(
      new URL('../commands/release-notes/release-notes.ts', import.meta.url),
      'utf8',
    )
    const index = readFileSync(
      new URL('../commands/release-notes/index.ts', import.meta.url),
      'utf8',
    )

    expect(repository).toContain("from '../../utils/releaseNotes.js'")
    expect(repository).toContain('fetchAndStoreChangelog')
    expect(repository).toContain('getStoredChangelog')
    expect(timeout).toContain('setTimeout')
    expect(timeout).toContain("new Error('Timeout')")
    expect(bootstrap).toContain('createGetReleaseNotesUseCase')
    expect(bootstrap).toContain('changelogRepository')
    expect(bootstrap).toContain('createReleaseNotesTimeout')
    expect(bootstrap).toContain('runReleaseNotesCommand')

    for (const source of [application, presentation, facade, index]) {
      expect(source).not.toContain('fetchAndStoreChangelog')
      expect(source).not.toContain('getStoredChangelog')
      expect(source).not.toContain('setTimeout')
    }
    expect(index).toContain("from '../../types/command.js'")
    expect(index).toContain("import('./release-notes.js')")
    expect(facade).toBe(
      [
        "export { call } from '",
        '../../bootstrap',
        "/releaseNotes.js'\n",
      ].join(''),
    )
  })

  test('preserves command metadata and lazy runtime identity', async () => {
    expect(command).toMatchObject({
      type: 'local',
      name: 'release-notes',
      description: 'View release notes',
      supportsNonInteractive: true,
    })
    const runtime = await command.load()
    expect(runtime.call).toBe(call)
  })
})
