import { expect, test } from 'bun:test'
import { readFile } from 'fs/promises'
import {
  submitTranscriptShare as compatibilitySubmit,
} from '../components/FeedbackSurvey/submitTranscriptShare.js'
import { submitTranscriptShare as composedSubmit } from './transcriptShare.js'

test('transcript share composition preserves the historical facade', () => {
  expect(compatibilitySubmit).toBe(composedSubmit)
  expect(composedSubmit.length).toBe(3)
})

test('transcript share layers keep UI and application free of external I/O', async () => {
  const [facade, application, fileReader, client] = await Promise.all([
    readFile(
      new URL('../components/FeedbackSurvey/submitTranscriptShare.ts', import.meta.url),
      'utf8',
    ),
    readFile(
      new URL('../application/feedback/submitTranscriptShare.ts', import.meta.url),
      'utf8',
    ),
    readFile(
      new URL('../infrastructure/session/transcriptShareFile.ts', import.meta.url),
      'utf8',
    ),
    readFile(
      new URL('../infrastructure/feedback/transcriptShareClient.ts', import.meta.url),
      'utf8',
    ),
  ])

  expect(facade).not.toContain("from 'fs/promises'")
  expect(facade).not.toContain("from 'axios'")
  expect(application).not.toContain("from 'fs/promises'")
  expect(application).not.toContain("from 'axios'")
  expect(application).not.toContain('process.platform')
  expect(fileReader).toContain("from 'fs/promises'")
  expect(client).toContain("from 'axios'")
})
