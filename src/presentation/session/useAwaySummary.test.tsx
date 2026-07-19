import { describe, expect, test } from 'bun:test'
import React from 'react'
import { PassThrough } from 'stream'
import { renderSync } from '../../ink/root.js'
import {
  type AwaySummaryHookRuntime,
  type SetAwaySummaryMessages,
  type TerminalFocusState,
  useAwaySummary,
} from './useAwaySummary.js'

type TestMessage = {
  id: string
  type: string
  subtype?: string
  isMeta?: boolean
  isCompactSummary?: boolean
}

type TestTimer = {
  callback: () => void
  delayMs: number
  cancelled: boolean
}

type RuntimeHarness = {
  runtime: AwaySummaryHookRuntime<TestMessage, TestTimer>
  timers: TestTimer[]
  subscribers: Set<() => void>
  setFocus(state: TerminalFocusState): void
  generatedSignals: AbortSignal[]
  generatedMessages: Array<readonly TestMessage[]>
  setGenerate(
    generate: (
      messages: readonly TestMessage[],
      signal: AbortSignal,
    ) => Promise<string | null>,
  ): void
}

function createRuntimeHarness(
  initialFocus: TerminalFocusState,
): RuntimeHarness {
  let focus = initialFocus
  let generate = async () => 'summary'
  const timers: TestTimer[] = []
  const subscribers = new Set<() => void>()
  const generatedSignals: AbortSignal[] = []
  const generatedMessages: Array<readonly TestMessage[]> = []

  return {
    runtime: {
      blurDelayMs: 300_000,
      getTerminalFocusState: () => focus,
      subscribeTerminalFocus: listener => {
        subscribers.add(listener)
        return () => subscribers.delete(listener)
      },
      schedule: (callback, delayMs) => {
        const timer = { callback, delayMs, cancelled: false }
        timers.push(timer)
        return timer
      },
      cancelTimer: timer => {
        timer.cancelled = true
      },
      createAbortController: () => new AbortController(),
      generateSummary: async (messages, signal) => {
        generatedMessages.push(messages)
        generatedSignals.push(signal)
        return generate(messages, signal)
      },
      createSummaryMessage: text => ({
        id: `summary:${text}`,
        type: 'system',
        subtype: 'away_summary',
      }),
    },
    timers,
    subscribers,
    setFocus(state) {
      focus = state
      for (const listener of subscribers) listener()
    },
    generatedSignals,
    generatedMessages,
    setGenerate(nextGenerate) {
      generate = nextGenerate
    },
  }
}

function createOutput(): PassThrough & { columns: number; rows: number } {
  const stdout = new PassThrough() as PassThrough & {
    columns: number
    rows: number
  }
  stdout.columns = 80
  stdout.rows = 24
  return stdout
}

function flushEffects(): Promise<void> {
  return new Promise(resolve => setImmediate(resolve))
}

describe('away summary presentation hook', () => {
  test('does not subscribe or schedule when the composed gate is disabled', async () => {
    const harness = createRuntimeHarness('blurred')
    const setMessages: SetAwaySummaryMessages<TestMessage> = () => {}

    function Reader(): null {
      useAwaySummary(
        harness.runtime,
        [{ id: 'user', type: 'user' }],
        setMessages,
        false,
        false,
      )
      return null
    }

    const stdout = createOutput()
    const instance = renderSync(<Reader />, {
      stdout: stdout as unknown as NodeJS.WriteStream,
      stdin: process.stdin,
      stderr: process.stderr,
      exitOnCtrlC: false,
      patchConsole: false,
    })

    try {
      await flushEffects()
      expect(harness.subscribers.size).toBe(0)
      expect(harness.timers).toHaveLength(0)
    } finally {
      instance.unmount()
      instance.cleanup()
    }
  })

  test('generates and appends a recap after the blur delay', async () => {
    const harness = createRuntimeHarness('blurred')
    const original = [{ id: 'user', type: 'user' }]
    let currentMessages = [...original]
    const setMessages: SetAwaySummaryMessages<TestMessage> = updater => {
      currentMessages = updater(currentMessages)
    }

    function Reader(): null {
      useAwaySummary(
        harness.runtime,
        original,
        setMessages,
        false,
        true,
      )
      return null
    }

    const stdout = createOutput()
    const instance = renderSync(<Reader />, {
      stdout: stdout as unknown as NodeJS.WriteStream,
      stdin: process.stdin,
      stderr: process.stderr,
      exitOnCtrlC: false,
      patchConsole: false,
    })

    try {
      await flushEffects()
      expect(harness.timers).toHaveLength(1)
      expect(harness.timers[0]?.delayMs).toBe(300_000)
      harness.timers[0]?.callback()
      await flushEffects()

      expect(harness.generatedMessages).toEqual([original])
      expect(currentMessages).toEqual([
        ...original,
        { id: 'summary:summary', type: 'system', subtype: 'away_summary' },
      ])
      expect(original).toHaveLength(1)
    } finally {
      instance.unmount()
      instance.cleanup()
    }
  })

  test('defers generation until an active turn finishes while still blurred', async () => {
    const harness = createRuntimeHarness('blurred')
    let currentMessages = [{ id: 'user', type: 'user' }]
    const setMessages: SetAwaySummaryMessages<TestMessage> = updater => {
      currentMessages = updater(currentMessages)
    }

    function Reader({ isLoading }: { isLoading: boolean }): null {
      useAwaySummary(
        harness.runtime,
        currentMessages,
        setMessages,
        isLoading,
        true,
      )
      return null
    }

    const stdout = createOutput()
    const instance = renderSync(<Reader isLoading={true} />, {
      stdout: stdout as unknown as NodeJS.WriteStream,
      stdin: process.stdin,
      stderr: process.stderr,
      exitOnCtrlC: false,
      patchConsole: false,
    })

    try {
      await flushEffects()
      harness.timers[0]?.callback()
      await flushEffects()
      expect(harness.generatedMessages).toHaveLength(0)

      instance.rerender(<Reader isLoading={false} />)
      await flushEffects()
      expect(harness.generatedMessages).toHaveLength(1)
      expect(currentMessages.at(-1)?.subtype).toBe('away_summary')
    } finally {
      instance.unmount()
      instance.cleanup()
    }
  })

  test('cancels timers and in-flight generation when focus returns', async () => {
    const harness = createRuntimeHarness('blurred')
    let resolveSummary: ((value: string | null) => void) | undefined
    harness.setGenerate(
      () =>
        new Promise(resolve => {
          resolveSummary = resolve
        }),
    )
    const original = [{ id: 'user', type: 'user' }]
    let currentMessages = [...original]
    const setMessages: SetAwaySummaryMessages<TestMessage> = updater => {
      currentMessages = updater(currentMessages)
    }

    function Reader(): null {
      useAwaySummary(
        harness.runtime,
        original,
        setMessages,
        false,
        true,
      )
      return null
    }

    const stdout = createOutput()
    const instance = renderSync(<Reader />, {
      stdout: stdout as unknown as NodeJS.WriteStream,
      stdin: process.stdin,
      stderr: process.stderr,
      exitOnCtrlC: false,
      patchConsole: false,
    })

    try {
      await flushEffects()
      const firstTimer = harness.timers[0]!
      harness.setFocus('focused')
      expect(firstTimer.cancelled).toBe(true)

      harness.setFocus('blurred')
      harness.timers[1]?.callback()
      await flushEffects()
      expect(harness.generatedSignals[0]?.aborted).toBe(false)

      harness.setFocus('focused')
      expect(harness.generatedSignals[0]?.aborted).toBe(true)
      resolveSummary?.('late summary')
      await flushEffects()
      expect(currentMessages).toEqual(original)
    } finally {
      instance.unmount()
      instance.cleanup()
    }
  })
})
