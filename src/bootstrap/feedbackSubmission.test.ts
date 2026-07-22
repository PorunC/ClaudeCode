import { expect, test } from 'bun:test'
import { readFile } from 'fs/promises'
import { submitFeedback as composedSubmit } from './feedbackSubmission.js'

test('feedback submission composition preserves the two-argument transport contract', () => {
  expect(composedSubmit.length).toBe(2)
})

test('feedback UI keeps HTTP and traffic policy in composition', async () => {
  const [component, command, composition, application, infrastructure] =
    await Promise.all([
      readFile(new URL('../components/Feedback.tsx', import.meta.url), 'utf8'),
      readFile(new URL('../commands/feedback/feedback.tsx', import.meta.url), 'utf8'),
      readFile(new URL('./feedbackSubmission.ts', import.meta.url), 'utf8'),
      readFile(new URL('../application/feedback/submitFeedback.ts', import.meta.url), 'utf8'),
      readFile(new URL('../infrastructure/feedback/feedbackClient.ts', import.meta.url), 'utf8'),
    ])

  expect(component).not.toContain("from 'axios'")
  expect(component).not.toContain('isEssentialTrafficOnly')
  expect(component).toContain('submitFeedback?:')
  expect(command).toContain('submitFeedback')
  expect(composition).toContain('isEssentialTrafficOnly')
  expect(application).not.toContain("from 'axios'")
  expect(infrastructure).toContain("from 'axios'")
})
