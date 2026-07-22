import { expect, test } from 'bun:test'
import { readFile } from 'fs/promises'

test('feedback UI and command keep transcript I/O in composition', async () => {
  const [component, command, composition] = await Promise.all([
    readFile(new URL('../components/Feedback.tsx', import.meta.url), 'utf8'),
    readFile(new URL('../commands/feedback/feedback.tsx', import.meta.url), 'utf8'),
    readFile(new URL('./feedbackTranscript.ts', import.meta.url), 'utf8'),
  ])

  expect(component).not.toContain("from 'fs/promises'")
  expect(component).not.toContain('getTranscriptPath')
  expect(component).toContain('loadRawTranscript?:')
  expect(command).toContain('loadFeedbackRawTranscript')
  expect(composition).toContain('loadRawTranscriptForSharing')
})
