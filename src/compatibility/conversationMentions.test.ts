import { expect, test } from 'bun:test'
import * as mentions from '../domain/conversation/mentions.js'
import * as legacy from '../utils/attachments.js'

test('attachment mention exports preserve their Domain identities', () => {
  expect(legacy.extractAtMentionedFiles).toBe(
    mentions.extractAtMentionedFiles,
  )
  expect(legacy.extractMcpResourceMentions).toBe(
    mentions.extractMcpResourceMentions,
  )
  expect(legacy.extractAgentMentions).toBe(
    mentions.extractAgentMentions,
  )
  expect(legacy.parseAtMentionedFileLines).toBe(
    mentions.parseAtMentionedFileLines,
  )
})
