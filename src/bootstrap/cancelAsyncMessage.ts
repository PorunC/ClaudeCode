import { createCancelAsyncMessageUseCase } from '../application/queue/cancelAsyncMessage.js'
import type { QueuedCommand } from '../types/textInputTypes.js'
import { dequeueAllMatching } from '../utils/messageQueueManager.js'

/** Production binding for SDK async-message queue cancellation. */
export const cancelAsyncMessage =
  createCancelAsyncMessageUseCase<QueuedCommand>({
    removeMatching: dequeueAllMatching,
  })
