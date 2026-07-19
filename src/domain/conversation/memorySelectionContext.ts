import type { Message } from '../../types/message.js'
import {
  isHumanTurn,
  isToolResultBlock,
} from './messageRules.js'

type UnknownRecord = Record<string, unknown>

export type SurfacedMemoryContext = {
  paths: Set<string>
  totalBytes: number
}

function asRecord(value: unknown): UnknownRecord | null {
  return typeof value === 'object' && value !== null
    ? (value as UnknownRecord)
    : null
}

/** Derive already surfaced memory paths and bytes from the current transcript. */
export function collectSurfacedMemories(
  messages: ReadonlyArray<unknown>,
): SurfacedMemoryContext {
  const paths = new Set<string>()
  let totalBytes = 0

  for (const message of messages) {
    const record = asRecord(message)
    if (record?.type !== 'attachment') continue
    const attachment = asRecord(record.attachment)
    if (attachment?.type !== 'relevant_memories') continue
    if (!Array.isArray(attachment.memories)) continue

    for (const memory of attachment.memories) {
      const item = asRecord(memory)
      if (typeof item?.path !== 'string') continue
      if (typeof item.content !== 'string') continue
      paths.add(item.path)
      totalBytes += item.content.length
    }
  }

  return { paths, totalBytes }
}

/**
 * Return tools that succeeded, and never failed, since the previous human turn.
 * Unresolved calls are omitted because their outcomes are not yet known.
 */
export function collectRecentSuccessfulTools(
  messages: ReadonlyArray<unknown>,
  lastUserMessage: unknown,
): readonly string[] {
  const useIdToName = new Map<string, string>()
  const resultByUseId = new Map<string, boolean>()

  for (let index = messages.length - 1; index >= 0; index--) {
    const message = messages[index]
    const record = asRecord(message)
    if (!record) continue
    if (
      isHumanTurn(record as Message) &&
      message !== lastUserMessage
    ) {
      break
    }

    const envelope = asRecord(record.message)
    if (!Array.isArray(envelope?.content)) continue

    if (record.type === 'assistant') {
      for (const value of envelope.content) {
        const block = asRecord(value)
        if (
          block?.type === 'tool_use' &&
          typeof block.id === 'string' &&
          typeof block.name === 'string'
        ) {
          useIdToName.set(block.id, block.name)
        }
      }
    } else if (record.type === 'user') {
      for (const block of envelope.content) {
        if (isToolResultBlock(block)) {
          resultByUseId.set(block.tool_use_id, block.is_error === true)
        }
      }
    }
  }

  const failed = new Set<string>()
  const succeeded = new Set<string>()
  for (const [id, name] of useIdToName) {
    const errored = resultByUseId.get(id)
    if (errored === undefined) continue
    if (errored) failed.add(name)
    else succeeded.add(name)
  }
  return [...succeeded].filter(name => !failed.has(name))
}
