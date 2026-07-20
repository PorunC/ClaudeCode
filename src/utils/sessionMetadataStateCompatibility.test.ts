import { expect, test } from 'bun:test'
import {
  clearSessionMetadata,
  restoreSessionMetadata,
} from './sessionStorage.js'

test('session metadata state facades preserve their signatures', () => {
  expect(restoreSessionMetadata.length).toBe(1)
  expect(clearSessionMetadata.length).toBe(0)
})
