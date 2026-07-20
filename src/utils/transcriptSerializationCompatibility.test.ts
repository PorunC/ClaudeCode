import { expect, test } from 'bun:test'
import { serializeTranscriptMessages } from '../domain/session/transcriptSerialization.js'
import { removeExtraFields } from './sessionStorage.js'

test('session storage preserves the transcript serialization facade', () => {
  expect(removeExtraFields).toBe(serializeTranscriptMessages)
  expect(removeExtraFields.length).toBe(1)
})
