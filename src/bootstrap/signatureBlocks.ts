import { feature } from 'bun:bundle'
import { stripSignatureBlocks as stripSignatureBlocksCore } from '../domain/conversation/signatureBlocks.js'
import type { Message } from '../types/message.js'

/** Bind compile-time connector support to the credential cleanup rule. */
export function stripSignatureBlocks(messages: Message[]): Message[] {
  return stripSignatureBlocksCore(
    messages,
    feature('CONNECTOR_TEXT') ? true : false,
  )
}
