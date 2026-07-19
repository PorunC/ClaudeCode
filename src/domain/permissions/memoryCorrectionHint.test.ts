import { expect, test } from 'bun:test'
import { appendMemoryCorrectionHint } from './memoryCorrectionHint.js'

test('memory correction hint preserves disabled messages', () => {
  expect(appendMemoryCorrectionHint('Rejected.', false)).toBe('Rejected.')
})

test('memory correction hint appends the established guidance', () => {
  expect(appendMemoryCorrectionHint('Rejected.', true)).toBe(
    "Rejected.\n\nNote: The user's next message may contain a correction or preference. Pay close attention — if they explain what went wrong or how they'd prefer you to work, consider saving that to memory for future sessions.",
  )
})
