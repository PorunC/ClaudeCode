const MAX_CACHED_REQUESTS = 5

export type CachedApiRequest = {
  timestamp: string
  request: unknown
}

export type PromptDumpState = {
  initialized: boolean
  messageCountSeen: number
  lastInitDataHash: string
  lastInitFingerprint: string
}

export type PromptDumpTrackerDependencies = {
  isInternalUser(): boolean
  nowIso(): string
  parseJson(body: string): unknown
  serializeJson(value: unknown): string
  hashString(value: string): string
  appendEntries(filePath: string, entries: string[]): void
}

function createDumpState(): PromptDumpState {
  return {
    initialized: false,
    messageCountSeen: 0,
    lastInitDataHash: '',
    lastInitFingerprint: '',
  }
}

function initFingerprint(request: Record<string, unknown>): string {
  const tools = request.tools as Array<{ name?: string }> | undefined
  const system = request.system as unknown[] | string | undefined
  const systemLength =
    typeof system === 'string'
      ? system.length
      : Array.isArray(system)
        ? system.reduce(
            (length: number, block) =>
              length +
              ((block as { text?: string }).text?.length ?? 0),
            0,
          )
        : 0
  const toolNames = tools?.map(tool => tool.name ?? '').join(',') ?? ''
  return `${request.model}|${toolNames}|${systemLength}`
}

/** Own prompt-dump cache and per-session projection through injected ports. */
export function createPromptDumpTracker(
  dependencies: PromptDumpTrackerDependencies,
) {
  const cachedApiRequests: CachedApiRequest[] = []
  const dumpState = new Map<string, PromptDumpState>()

  function getLastApiRequests(): CachedApiRequest[] {
    return [...cachedApiRequests]
  }

  function clearApiRequestCache(): void {
    cachedApiRequests.length = 0
  }

  function clearDumpState(agentIdOrSessionId: string): void {
    dumpState.delete(agentIdOrSessionId)
  }

  function clearAllDumpState(): void {
    dumpState.clear()
  }

  function addApiRequestToCache(requestData: unknown): void {
    if (!dependencies.isInternalUser()) return

    cachedApiRequests.push({
      timestamp: dependencies.nowIso(),
      request: requestData,
    })
    if (cachedApiRequests.length > MAX_CACHED_REQUESTS) {
      cachedApiRequests.shift()
    }
  }

  function getOrCreateDumpState(
    agentIdOrSessionId: string,
  ): PromptDumpState {
    const existing = dumpState.get(agentIdOrSessionId)
    if (existing) return existing

    const state = createDumpState()
    dumpState.set(agentIdOrSessionId, state)
    return state
  }

  function dumpRequest(
    body: string,
    timestamp: string,
    state: PromptDumpState,
    filePath: string,
  ): void {
    try {
      const request = dependencies.parseJson(body) as Record<string, unknown>
      addApiRequestToCache(request)

      if (!dependencies.isInternalUser()) return
      const entries: string[] = []
      const messages = (request.messages ?? []) as Array<{ role?: string }>
      const fingerprint = initFingerprint(request)

      if (
        !state.initialized ||
        fingerprint !== state.lastInitFingerprint
      ) {
        const { messages: _, ...initData } = request
        const initDataString = dependencies.serializeJson(initData)
        const initDataHash = dependencies.hashString(initDataString)
        state.lastInitFingerprint = fingerprint

        if (!state.initialized) {
          state.initialized = true
          state.lastInitDataHash = initDataHash
          entries.push(
            `{"type":"init","timestamp":"${timestamp}","data":${initDataString}}`,
          )
        } else if (initDataHash !== state.lastInitDataHash) {
          state.lastInitDataHash = initDataHash
          entries.push(
            `{"type":"system_update","timestamp":"${timestamp}","data":${initDataString}}`,
          )
        }
      }

      for (const message of messages.slice(state.messageCountSeen)) {
        if (message.role === 'user') {
          entries.push(
            dependencies.serializeJson({
              type: 'message',
              timestamp,
              data: message,
            }),
          )
        }
      }
      state.messageCountSeen = messages.length

      dependencies.appendEntries(filePath, entries)
    } catch {
      // Prompt dumping is best-effort debug tooling.
    }
  }

  return {
    getLastApiRequests,
    clearApiRequestCache,
    clearDumpState,
    clearAllDumpState,
    addApiRequestToCache,
    getOrCreateDumpState,
    dumpRequest,
  }
}

export type PromptDumpTracker = ReturnType<typeof createPromptDumpTracker>
