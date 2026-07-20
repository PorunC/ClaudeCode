import { expect, test } from 'bun:test'
import {
  isChainParticipant as isChainParticipantOwner,
  isTranscriptMessage as isTranscriptMessageOwner,
} from '../domain/session/transcriptPolicy.js'
import {
  isChainParticipant,
  isTranscriptMessage,
} from './sessionStorage.js'

test('session storage preserves transcript policy facade identities', () => {
  expect(isTranscriptMessage).toBe(isTranscriptMessageOwner)
  expect(isChainParticipant).toBe(isChainParticipantOwner)
})
