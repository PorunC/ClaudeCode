import { feature } from 'bun:bundle'
import { createAwaySummaryMessage } from '../infrastructure/messages/createSystemMessage.js'
import {
  getTerminalFocusState,
  subscribeTerminalFocus,
} from '../ink/terminal-focus-state.js'
import {
  type AwaySummaryHookRuntime,
  type SetAwaySummaryMessages,
  useAwaySummary as useAwaySummaryPresentation,
} from '../presentation/session/useAwaySummary.js'
import { getFeatureValue_CACHED_MAY_BE_STALE } from '../services/analytics/growthbook.js'
import type { Message } from '../types/message.js'
import { generateAwaySummary } from './awaySummary.js'

const BLUR_DELAY_MS = 5 * 60_000

const runtime: AwaySummaryHookRuntime<
  Message,
  ReturnType<typeof setTimeout>
> = {
  blurDelayMs: BLUR_DELAY_MS,
  getTerminalFocusState,
  subscribeTerminalFocus,
  schedule: (callback, delayMs) => setTimeout(callback, delayMs),
  cancelTimer: timer => clearTimeout(timer),
  createAbortController: () => new AbortController(),
  generateSummary: generateAwaySummary,
  createSummaryMessage: createAwaySummaryMessage,
}

/** Bind compile/runtime gates and terminal adapters to the presentation hook. */
export function useAwaySummary(
  messages: readonly Message[],
  setMessages: SetAwaySummaryMessages<Message>,
  isLoading: boolean,
): void {
  if (!feature('AWAY_SUMMARY')) return

  // Preserve the established 3P default and live GrowthBook read per render.
  const enabled = getFeatureValue_CACHED_MAY_BE_STALE(
    'tengu_sedge_lantern',
    false,
  )
  // biome-ignore lint/correctness/useHookAtTopLevel: feature() is a compile-time constant
  useAwaySummaryPresentation(
    runtime,
    messages,
    setMessages,
    isLoading,
    enabled,
  )
}
