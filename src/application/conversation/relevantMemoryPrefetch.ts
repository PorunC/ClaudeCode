import type { Message } from '../../types/message.js'
import { getUserMessageText } from '../../domain/conversation/messageText.js'
import {
  collectRecentSuccessfulTools,
  collectSurfacedMemories,
} from '../../domain/conversation/memorySelectionContext.js'

export type RelevantMemoryPrefetchHandle<Attachment> = {
  promise: Promise<Attachment[]>
  settledAt: number | null
  consumedOnIteration: number
  [Symbol.dispose](): void
}

export type RelevantMemoryPrefetchDependencies<Attachment> = Readonly<{
  isAutoMemoryEnabled(): boolean
  isRolloutEnabled(): boolean
  maxSessionBytes: number
  createChildController(parent: AbortController): AbortController
  now(): number
  getRelevantMemoryAttachments(
    input: string,
    recentTools: readonly string[],
    signal: AbortSignal,
    alreadySurfaced: ReadonlySet<string>,
  ): Promise<Attachment[]>
  isAbortError(error: unknown): boolean
  reportError(error: unknown): void
  reportCollected(metadata: {
    hiddenByFirstIteration: boolean
    consumedOnIteration: number
    latencyMs: number
  }): void
}>

/** Start a non-blocking relevant-memory search with explicit lifecycle ports. */
export function startRelevantMemoryPrefetch<Attachment>(
  messages: ReadonlyArray<Message>,
  parentController: AbortController,
  dependencies: RelevantMemoryPrefetchDependencies<Attachment>,
): RelevantMemoryPrefetchHandle<Attachment> | undefined {
  if (
    !dependencies.isAutoMemoryEnabled() ||
    !dependencies.isRolloutEnabled()
  ) {
    return undefined
  }

  const lastUserMessage = messages.findLast(
    message => message.type === 'user' && !message.isMeta,
  )
  if (!lastUserMessage) return undefined

  const input = getUserMessageText(lastUserMessage)
  if (!input || !/\s/.test(input.trim())) return undefined

  const surfaced = collectSurfacedMemories(messages)
  if (surfaced.totalBytes >= dependencies.maxSessionBytes) return undefined

  const controller = dependencies.createChildController(parentController)
  const firedAt = dependencies.now()
  const promise = dependencies
    .getRelevantMemoryAttachments(
      input,
      collectRecentSuccessfulTools(messages, lastUserMessage),
      controller.signal,
      surfaced.paths,
    )
    .catch(error => {
      if (!dependencies.isAbortError(error)) {
        dependencies.reportError(error)
      }
      return []
    })

  const handle: RelevantMemoryPrefetchHandle<Attachment> = {
    promise,
    settledAt: null,
    consumedOnIteration: -1,
    [Symbol.dispose]() {
      controller.abort()
      dependencies.reportCollected({
        hiddenByFirstIteration:
          handle.settledAt !== null && handle.consumedOnIteration === 0,
        consumedOnIteration: handle.consumedOnIteration,
        latencyMs: (handle.settledAt ?? dependencies.now()) - firedAt,
      })
    },
  }
  void promise.finally(() => {
    handle.settledAt = dependencies.now()
  })
  return handle
}
