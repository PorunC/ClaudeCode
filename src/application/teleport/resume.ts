import type { Message } from '../../types/message.js'

export type TeleportRemoteResponse = {
  log: Message[]
  branch?: string
}

export type TeleportMessageDeserializer = (
  messages: Message[],
) => Message[]
