import { useEffect, useRef } from 'react'
import {
  hasSummarySinceLastUserTurn,
  type AwaySummaryHistoryEntry,
} from '../../domain/session/awaySummary.js'

export type TerminalFocusState = 'focused' | 'blurred' | 'unknown'

export type AwaySummaryHookRuntime<Message, Timer> = {
  blurDelayMs: number
  getTerminalFocusState(): TerminalFocusState
  subscribeTerminalFocus(listener: () => void): () => void
  schedule(callback: () => void, delayMs: number): Timer
  cancelTimer(timer: Timer): void
  createAbortController(): AbortController
  generateSummary(
    messages: readonly Message[],
    signal: AbortSignal,
  ): Promise<string | null>
  createSummaryMessage(text: string): Message
}

export type SetAwaySummaryMessages<Message> = (
  updater: (previous: Message[]) => Message[],
) => void

/** Collect terminal-focus input and invoke the composed away-summary use case. */
export function useAwaySummary<
  Message extends AwaySummaryHistoryEntry,
  Timer,
>(
  runtime: AwaySummaryHookRuntime<Message, Timer>,
  messages: readonly Message[],
  setMessages: SetAwaySummaryMessages<Message>,
  isLoading: boolean,
  enabled: boolean,
): void {
  const timerRef = useRef<Timer | null>(null)
  const abortRef = useRef<AbortController | null>(null)
  const messagesRef = useRef(messages)
  const isLoadingRef = useRef(isLoading)
  const pendingRef = useRef(false)
  const generateRef = useRef<(() => Promise<void>) | null>(null)

  messagesRef.current = messages
  isLoadingRef.current = isLoading

  useEffect(() => {
    if (!enabled) return

    function clearTimer(): void {
      if (timerRef.current !== null) {
        runtime.cancelTimer(timerRef.current)
        timerRef.current = null
      }
    }

    function abortInFlight(): void {
      abortRef.current?.abort()
      abortRef.current = null
    }

    async function generate(): Promise<void> {
      pendingRef.current = false
      if (hasSummarySinceLastUserTurn(messagesRef.current)) return
      abortInFlight()
      const controller = runtime.createAbortController()
      abortRef.current = controller
      const text = await runtime.generateSummary(
        messagesRef.current,
        controller.signal,
      )
      if (controller.signal.aborted || text === null) return
      setMessages(previous => [
        ...previous,
        runtime.createSummaryMessage(text),
      ])
    }

    function onBlurTimerFire(): void {
      timerRef.current = null
      if (isLoadingRef.current) {
        pendingRef.current = true
        return
      }
      void generate()
    }

    function onFocusChange(): void {
      const state = runtime.getTerminalFocusState()
      if (state === 'blurred') {
        clearTimer()
        timerRef.current = runtime.schedule(
          onBlurTimerFire,
          runtime.blurDelayMs,
        )
      } else if (state === 'focused') {
        clearTimer()
        abortInFlight()
        pendingRef.current = false
      }
      // 'unknown' is a no-op for terminals without focus reporting.
    }

    const unsubscribe = runtime.subscribeTerminalFocus(onFocusChange)
    onFocusChange()
    generateRef.current = generate

    return () => {
      unsubscribe()
      clearTimer()
      abortInFlight()
      generateRef.current = null
    }
  }, [enabled, runtime, setMessages])

  // A blur timer that fired mid-turn runs when the turn finishes.
  useEffect(() => {
    if (isLoading) return
    if (!pendingRef.current) return
    if (runtime.getTerminalFocusState() !== 'blurred') return
    void generateRef.current?.()
  }, [isLoading, runtime])
}
