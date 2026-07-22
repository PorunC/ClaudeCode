import { describe, expect, test } from 'bun:test'
import {
  loadRawTranscriptForSharing,
  type TranscriptShareFileDependencies,
} from './transcriptShareFile.js'

function createDependencies(
  overrides: Partial<TranscriptShareFileDependencies> = {},
): TranscriptShareFileDependencies {
  return {
    getTranscriptPath: () => '/session.jsonl',
    stat: async () => ({ size: 12 }),
    readFile: async () => 'raw transcript',
    logWarning: () => {},
    ...overrides,
  }
}

describe('transcript share file infrastructure', () => {
  test('reads a bounded transcript', async () => {
    await expect(loadRawTranscriptForSharing(createDependencies())).resolves.toBe(
      'raw transcript',
    )
  })

  test('skips oversized transcripts and preserves the warning', async () => {
    const warnings: string[] = []
    await expect(
      loadRawTranscriptForSharing(
        createDependencies({
          stat: async () => ({ size: 50 * 1024 * 1024 + 1 }),
          logWarning: message => warnings.push(message),
        }),
      ),
    ).resolves.toBeUndefined()
    expect(warnings[0]).toContain('file too large')
  })

  test('returns undefined when the session file is unavailable', async () => {
    await expect(
      loadRawTranscriptForSharing(
        createDependencies({
          stat: async () => {
            throw new Error('missing')
          },
        }),
      ),
    ).resolves.toBeUndefined()
  })
})
