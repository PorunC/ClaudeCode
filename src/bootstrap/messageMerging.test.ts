import { describe, expect, test } from 'bun:test'
import { mergeAssistantMessages as mergeAssistantMessagesCore } from '../infrastructure/messages/messageMerging.js'
import {
  mergeAssistantMessages,
  mergeUserContentBlocks,
  mergeUserMessages,
  mergeUserMessagesAndToolResults,
} from './messageMerging.js'

describe('message merging composition', () => {
  test('preserves compatibility facade identities', async () => {
    const legacy = await import('../utils/messages.js')

    expect(legacy.mergeAssistantMessages).toBe(mergeAssistantMessages)
    expect(mergeAssistantMessages).toBe(mergeAssistantMessagesCore)
    expect(legacy.mergeUserContentBlocks).toBe(mergeUserContentBlocks)
    expect(legacy.mergeUserMessages).toBe(mergeUserMessages)
    expect(legacy.mergeUserMessagesAndToolResults).toBe(
      mergeUserMessagesAndToolResults,
    )
  })
})
