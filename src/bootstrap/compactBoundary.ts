import { feature } from 'bun:bundle'
import { sliceMessagesAfterCompactBoundary } from '../domain/conversation/compactBoundary.js'
import type { Message, NormalizedMessage } from '../types/message.js'

/**
 * Return messages from the final compact boundary onward, including the
 * boundary. When HISTORY_SNIP is enabled, model-facing callers also receive
 * the snip projection. Pass `{ includeSnipped: true }` for UI scrollback paths
 * that must retain snipped messages.
 *
 * The boundary is a system message and normalizeMessagesForAPI filters it
 * later. Keep feature() directly in this branch for Bun dead-code elimination.
 */
export function getMessagesAfterCompactBoundary<
  T extends Message | NormalizedMessage,
>(messages: T[], options?: { includeSnipped?: boolean }): T[] {
  const sliced = sliceMessagesAfterCompactBoundary(messages)
  if (!options?.includeSnipped && feature('HISTORY_SNIP')) {
    /* eslint-disable @typescript-eslint/no-require-imports */
    const { projectSnippedView } =
      require('../services/compact/snipProjection.js') as typeof import('../services/compact/snipProjection.js')
    /* eslint-enable @typescript-eslint/no-require-imports */
    return projectSnippedView(sliced as Message[]) as T[]
  }
  return sliced
}
