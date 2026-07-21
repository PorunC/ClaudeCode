import { expect, test } from 'bun:test'
import { isProcessRunning } from './processLiveness.js'

test('checks process liveness with signal zero', () => {
  const calls: unknown[] = []

  expect(
    isProcessRunning(123, (pid, signal) => {
      calls.push([pid, signal])
    }),
  ).toBe(true)
  expect(calls).toEqual([[123, 0]])
})

test('treats any process signal failure as not running', () => {
  expect(
    isProcessRunning(123, () => {
      throw new Error('missing')
    }),
  ).toBe(false)
})
