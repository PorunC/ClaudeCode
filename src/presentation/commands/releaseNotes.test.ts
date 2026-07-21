import { describe, expect, test } from 'bun:test'
import type { ReleaseNotesResult } from '../../application/releaseNotes/getReleaseNotes.js'
import {
  formatReleaseNotes,
  formatReleaseNotesResult,
  runReleaseNotesCommand,
} from './releaseNotes.js'

describe('release-notes presentation', () => {
  test('preserves version order, bullet formatting, and separators', () => {
    expect(
      formatReleaseNotes([
        ['1.0.0', ['first', 'second']],
        ['2.0.0', ['third']],
      ]),
    ).toBe(
      'Version 1.0.0:\n· first\n· second\n\nVersion 2.0.0:\n· third',
    )
    expect(formatReleaseNotes([])).toBe('')
  })

  test('formats note and link outcomes exactly', () => {
    expect(
      formatReleaseNotesResult({
        type: 'notes',
        notes: [['1.0.0', ['fixed']]],
      }),
    ).toEqual({ type: 'text', value: 'Version 1.0.0:\n· fixed' })
    expect(
      formatReleaseNotesResult({
        type: 'link',
        url: 'https://example.test/changelog',
      }),
    ).toEqual({
      type: 'text',
      value:
        'See the full changelog at: https://example.test/changelog',
    })
  })

  test('waits for the injected use case and formats its result', async () => {
    const events: string[] = []
    const result: ReleaseNotesResult = {
      type: 'notes',
      notes: [['3.0.0', ['new']]],
    }

    expect(
      await runReleaseNotesCommand(async () => {
        events.push('get')
        return result
      }),
    ).toEqual({ type: 'text', value: 'Version 3.0.0:\n· new' })
    expect(events).toEqual(['get'])
  })
})
