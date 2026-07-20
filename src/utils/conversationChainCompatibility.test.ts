import { expect, test } from 'bun:test'
import { buildConversationChain as buildConversationChainOwner } from '../infrastructure/session/conversationChain.js'
import { buildConversationChain } from './sessionStorage.js'

test('session storage preserves the conversation chain facade', () => {
  expect(buildConversationChain).toBe(buildConversationChainOwner)
  expect(buildConversationChain.length).toBe(2)
})
