import type { ClientOptions } from '@anthropic-ai/sdk'
import type {
  PromptDumpState,
  PromptDumpTracker,
} from '../../application/telemetry/promptDumpTracker.js'

type DumpRequest = PromptDumpTracker['dumpRequest']

export type PromptDumpFetchDependencies = {
  agentIdOrSessionId: string
  filePath: string
  tracker: Pick<
    PromptDumpTracker,
    'getOrCreateDumpState' | 'dumpRequest'
  >
  isInternalUser(): boolean
  captureResponse(
    response: Response,
    timestamp: string,
    filePath: string,
  ): Promise<void>
}

export type PromptDumpFetchRuntime = {
  nowIso(): string
  scheduleRequestDump(
    callback: DumpRequest,
    body: string,
    timestamp: string,
    state: PromptDumpState,
    filePath: string,
  ): void
  fetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response>
}

const defaultRuntime: PromptDumpFetchRuntime = {
  nowIso: () => new Date().toISOString(),
  scheduleRequestDump: (callback, body, timestamp, state, filePath) => {
    setImmediate(callback, body, timestamp, state, filePath)
  },
  fetch: (input, init) => globalThis.fetch(input, init),
}

/** Decorate fetch with deferred request and detached response capture. */
export function createPromptDumpFetch(
  dependencies: PromptDumpFetchDependencies,
  runtime: PromptDumpFetchRuntime = defaultRuntime,
): ClientOptions['fetch'] {
  return async (input: RequestInfo | URL, init?: RequestInit) => {
    const state = dependencies.tracker.getOrCreateDumpState(
      dependencies.agentIdOrSessionId,
    )
    let timestamp: string | undefined

    if (init?.method === 'POST' && init.body) {
      timestamp = runtime.nowIso()
      runtime.scheduleRequestDump(
        dependencies.tracker.dumpRequest,
        init.body as string,
        timestamp,
        state,
        dependencies.filePath,
      )
    }

    const response = await runtime.fetch(input, init)

    if (timestamp && response.ok && dependencies.isInternalUser()) {
      const cloned = response.clone()
      void dependencies.captureResponse(
        cloned,
        timestamp,
        dependencies.filePath,
      )
    }

    return response
  }
}
