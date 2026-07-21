import { expect, test } from 'bun:test'
import stripAnsi from 'strip-ansi'
import { formatCurrentSessionCost } from './sessionCost.js'

test('session cost adapter exposes the established formatted total', () => {
  const output = stripAnsi(formatCurrentSessionCost())
  expect(output).toContain('Total cost:')
  expect(output).toContain('Total duration (API):')
  expect(output).toContain('Total duration (wall):')
  expect(output).toContain('Total code changes:')
  expect(output).toMatch(/Usage(?: by model)?:/)
})
