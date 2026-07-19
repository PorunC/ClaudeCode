const MAX_TRACKED_SOURCES = 10
const MIN_CACHE_MISS_TOKENS = 2_000
const CACHE_TTL_5MIN_MS = 5 * 60 * 1000

export const CACHE_TTL_1HOUR_MS = 60 * 60 * 1000

const TRACKED_SOURCE_PREFIXES = [
  'repl_main_thread',
  'sdk',
  'agent:custom',
  'agent:default',
  'agent:builtin',
]

export type PromptCacheSystemBlock = {
  text: string
  cache_control?: unknown
}

export type PromptCacheToolSchema = Record<string, unknown> & {
  name?: string
  description?: unknown
  input_schema?: unknown
  cache_control?: unknown
}

export type PromptCacheStateSnapshot = {
  system: PromptCacheSystemBlock[]
  toolSchemas: PromptCacheToolSchema[]
  querySource: string
  model: string
  agentId?: string
  fastMode?: boolean
  globalCacheStrategy?: string
  betas?: readonly string[]
  autoModeActive?: boolean
  isUsingOverage?: boolean
  cachedMCEnabled?: boolean
  effortValue?: string | number
  extraBodyParams?: unknown
}

export type PromptCacheBreakTelemetry = {
  systemPromptChanged: boolean
  toolSchemasChanged: boolean
  modelChanged: boolean
  fastModeChanged: boolean
  cacheControlChanged: boolean
  globalCacheStrategyChanged: boolean
  betasChanged: boolean
  autoModeChanged: boolean
  overageChanged: boolean
  cachedMCChanged: boolean
  effortChanged: boolean
  extraBodyChanged: boolean
  addedToolCount: number
  removedToolCount: number
  systemCharDelta: number
  addedTools: string
  removedTools: string
  changedToolSchemas: string
  addedBetas: string
  removedBetas: string
  prevGlobalCacheStrategy: string
  newGlobalCacheStrategy: string
  callNumber: number
  prevCacheReadTokens: number
  cacheReadTokens: number
  cacheCreationTokens: number
  timeSinceLastAssistantMsg: number
  lastAssistantMsgOver5minAgo: boolean
  lastAssistantMsgOver1hAgo: boolean
  requestId: string
}

type PendingChanges = {
  systemPromptChanged: boolean
  toolSchemasChanged: boolean
  modelChanged: boolean
  fastModeChanged: boolean
  cacheControlChanged: boolean
  globalCacheStrategyChanged: boolean
  betasChanged: boolean
  autoModeChanged: boolean
  overageChanged: boolean
  cachedMCChanged: boolean
  effortChanged: boolean
  extraBodyChanged: boolean
  addedToolCount: number
  removedToolCount: number
  systemCharDelta: number
  addedTools: string[]
  removedTools: string[]
  changedToolSchemas: string[]
  previousModel: string
  newModel: string
  prevGlobalCacheStrategy: string
  newGlobalCacheStrategy: string
  addedBetas: string[]
  removedBetas: string[]
  prevEffortValue: string
  newEffortValue: string
  buildPrevDiffableContent: () => string
}

type PreviousState = {
  systemHash: number
  toolsHash: number
  cacheControlHash: number
  toolNames: string[]
  perToolHashes: Record<string, number>
  systemCharCount: number
  model: string
  fastMode: boolean
  globalCacheStrategy: string
  betas: string[]
  autoModeActive: boolean
  isUsingOverage: boolean
  cachedMCEnabled: boolean
  effortValue: string
  extraBodyHash: number
  callCount: number
  pendingChanges: PendingChanges | null
  prevCacheReadTokens: number | null
  cacheDeletionsPending: boolean
  buildDiffableContent: () => string
}

export type PromptCacheBreakCheck = {
  querySource: string
  cacheReadTokens: number
  cacheCreationTokens: number
  getTimeSinceLastAssistantMsg(): number | null
  agentId?: string
  requestId?: string | null
}

export type PromptCacheBreakOutcome =
  | { type: 'none' }
  | {
      type: 'expected_deletion'
      key: string
      previousCacheReadTokens: number
      cacheReadTokens: number
      complete(): void
    }
  | {
      type: 'break'
      key: string
      reason: string
      telemetry: PromptCacheBreakTelemetry
      callNumber: number
      previousCacheReadTokens: number
      cacheReadTokens: number
      cacheCreationTokens: number
      buildPreviousContent?: () => string
      buildCurrentContent?: () => string
      complete(): void
    }

export type PromptCacheBreakTrackerDependencies = {
  hashValue(value: unknown): number
  serialize(value: unknown): string
}

function getTrackingKey(
  querySource: string,
  agentId?: string,
): string | null {
  if (querySource === 'compact') return 'repl_main_thread'
  for (const prefix of TRACKED_SOURCE_PREFIXES) {
    if (querySource.startsWith(prefix)) return agentId || querySource
  }
  return null
}

function stripCacheControl(
  items: ReadonlyArray<Record<string, unknown>>,
): unknown[] {
  return items.map(item => {
    if (!('cache_control' in item)) return item
    const { cache_control: _, ...rest } = item
    return rest
  })
}

function sanitizeToolName(name: string): string {
  return name.startsWith('mcp__') ? 'mcp' : name
}

function getSystemCharCount(system: PromptCacheSystemBlock[]): number {
  let total = 0
  for (const block of system) total += block.text.length
  return total
}

/** Track prompt-cache state transitions without runtime or I/O dependencies. */
export function createPromptCacheBreakTracker(
  dependencies: PromptCacheBreakTrackerDependencies,
) {
  const previousStateBySource = new Map<string, PreviousState>()

  function computePerToolHashes(
    strippedTools: ReadonlyArray<unknown>,
    names: string[],
  ): Record<string, number> {
    const hashes: Record<string, number> = {}
    for (let index = 0; index < strippedTools.length; index += 1) {
      hashes[names[index] ?? `__idx_${index}`] = dependencies.hashValue(
        strippedTools[index],
      )
    }
    return hashes
  }

  function buildDiffableContent(
    system: PromptCacheSystemBlock[],
    tools: PromptCacheToolSchema[],
    model: string,
  ): string {
    const systemText = system.map(block => block.text).join('\n\n')
    const toolDetails = tools
      .map(tool => {
        if (!('name' in tool)) return 'unknown'
        const description =
          'description' in tool ? tool.description : ''
        const schema =
          'input_schema' in tool
            ? dependencies.serialize(tool.input_schema)
            : ''
        return `${tool.name}\n  description: ${description}\n  input_schema: ${schema}`
      })
      .sort()
      .join('\n\n')
    return `Model: ${model}\n\n=== System Prompt ===\n\n${systemText}\n\n=== Tools (${tools.length}) ===\n\n${toolDetails}\n`
  }

  function recordPromptState(snapshot: PromptCacheStateSnapshot): void {
    const {
      system,
      toolSchemas,
      querySource,
      model,
      agentId,
      fastMode,
      globalCacheStrategy = '',
      betas = [],
      autoModeActive = false,
      isUsingOverage = false,
      cachedMCEnabled = false,
      effortValue,
      extraBodyParams,
    } = snapshot
    const key = getTrackingKey(querySource, agentId)
    if (!key) return

    const strippedSystem = stripCacheControl(
      system as unknown as ReadonlyArray<Record<string, unknown>>,
    )
    const strippedTools = stripCacheControl(toolSchemas)
    const systemHash = dependencies.hashValue(strippedSystem)
    const toolsHash = dependencies.hashValue(strippedTools)
    const cacheControlHash = dependencies.hashValue(
      system.map(block =>
        'cache_control' in block ? block.cache_control : null,
      ),
    )
    const toolNames = toolSchemas.map(tool =>
      'name' in tool ? (tool.name as string) : 'unknown',
    )
    const computeToolHashes = () =>
      computePerToolHashes(strippedTools, toolNames)
    const systemCharCount = getSystemCharCount(system)
    const lazyDiffableContent = () =>
      buildDiffableContent(system, toolSchemas, model)
    const isFastMode = fastMode ?? false
    const sortedBetas = [...betas].sort()
    const effortString =
      effortValue === undefined ? '' : String(effortValue)
    const extraBodyHash =
      extraBodyParams === undefined
        ? 0
        : dependencies.hashValue(extraBodyParams)
    const previous = previousStateBySource.get(key)

    if (!previous) {
      while (previousStateBySource.size >= MAX_TRACKED_SOURCES) {
        const oldest = previousStateBySource.keys().next().value
        if (oldest !== undefined) previousStateBySource.delete(oldest)
      }
      previousStateBySource.set(key, {
        systemHash,
        toolsHash,
        cacheControlHash,
        toolNames,
        perToolHashes: computeToolHashes(),
        systemCharCount,
        model,
        fastMode: isFastMode,
        globalCacheStrategy,
        betas: sortedBetas,
        autoModeActive,
        isUsingOverage,
        cachedMCEnabled,
        effortValue: effortString,
        extraBodyHash,
        callCount: 1,
        pendingChanges: null,
        prevCacheReadTokens: null,
        cacheDeletionsPending: false,
        buildDiffableContent: lazyDiffableContent,
      })
      return
    }

    previous.callCount += 1
    const systemPromptChanged = systemHash !== previous.systemHash
    const toolSchemasChanged = toolsHash !== previous.toolsHash
    const modelChanged = model !== previous.model
    const fastModeChanged = isFastMode !== previous.fastMode
    const cacheControlChanged =
      cacheControlHash !== previous.cacheControlHash
    const globalCacheStrategyChanged =
      globalCacheStrategy !== previous.globalCacheStrategy
    const betasChanged =
      sortedBetas.length !== previous.betas.length ||
      sortedBetas.some((beta, index) => beta !== previous.betas[index])
    const autoModeChanged = autoModeActive !== previous.autoModeActive
    const overageChanged = isUsingOverage !== previous.isUsingOverage
    const cachedMCChanged = cachedMCEnabled !== previous.cachedMCEnabled
    const effortChanged = effortString !== previous.effortValue
    const extraBodyChanged = extraBodyHash !== previous.extraBodyHash

    if (
      systemPromptChanged ||
      toolSchemasChanged ||
      modelChanged ||
      fastModeChanged ||
      cacheControlChanged ||
      globalCacheStrategyChanged ||
      betasChanged ||
      autoModeChanged ||
      overageChanged ||
      cachedMCChanged ||
      effortChanged ||
      extraBodyChanged
    ) {
      const previousToolSet = new Set(previous.toolNames)
      const newToolSet = new Set(toolNames)
      const previousBetaSet = new Set(previous.betas)
      const newBetaSet = new Set(sortedBetas)
      const addedTools = toolNames.filter(name => !previousToolSet.has(name))
      const removedTools = previous.toolNames.filter(
        name => !newToolSet.has(name),
      )
      const changedToolSchemas: string[] = []
      if (toolSchemasChanged) {
        const newHashes = computeToolHashes()
        for (const name of toolNames) {
          if (!previousToolSet.has(name)) continue
          if (newHashes[name] !== previous.perToolHashes[name]) {
            changedToolSchemas.push(name)
          }
        }
        previous.perToolHashes = newHashes
      }
      previous.pendingChanges = {
        systemPromptChanged,
        toolSchemasChanged,
        modelChanged,
        fastModeChanged,
        cacheControlChanged,
        globalCacheStrategyChanged,
        betasChanged,
        autoModeChanged,
        overageChanged,
        cachedMCChanged,
        effortChanged,
        extraBodyChanged,
        addedToolCount: addedTools.length,
        removedToolCount: removedTools.length,
        systemCharDelta: systemCharCount - previous.systemCharCount,
        addedTools,
        removedTools,
        changedToolSchemas,
        previousModel: previous.model,
        newModel: model,
        prevGlobalCacheStrategy: previous.globalCacheStrategy,
        newGlobalCacheStrategy: globalCacheStrategy,
        addedBetas: sortedBetas.filter(
          beta => !previousBetaSet.has(beta),
        ),
        removedBetas: previous.betas.filter(
          beta => !newBetaSet.has(beta),
        ),
        prevEffortValue: previous.effortValue,
        newEffortValue: effortString,
        buildPrevDiffableContent: previous.buildDiffableContent,
      }
    } else {
      previous.pendingChanges = null
    }

    previous.systemHash = systemHash
    previous.toolsHash = toolsHash
    previous.cacheControlHash = cacheControlHash
    previous.toolNames = toolNames
    previous.systemCharCount = systemCharCount
    previous.model = model
    previous.fastMode = isFastMode
    previous.globalCacheStrategy = globalCacheStrategy
    previous.betas = sortedBetas
    previous.autoModeActive = autoModeActive
    previous.isUsingOverage = isUsingOverage
    previous.cachedMCEnabled = cachedMCEnabled
    previous.effortValue = effortString
    previous.extraBodyHash = extraBodyHash
    previous.buildDiffableContent = lazyDiffableContent
  }

  function checkResponseForCacheBreak(
    input: PromptCacheBreakCheck,
  ): PromptCacheBreakOutcome {
    const key = getTrackingKey(input.querySource, input.agentId)
    if (!key) return { type: 'none' }
    const state = previousStateBySource.get(key)
    if (!state || state.model.includes('haiku')) return { type: 'none' }

    const previousCacheReadTokens = state.prevCacheReadTokens
    state.prevCacheReadTokens = input.cacheReadTokens
    const timeSinceLastAssistantMsg =
      input.getTimeSinceLastAssistantMsg()
    if (previousCacheReadTokens === null) return { type: 'none' }

    const changes = state.pendingChanges
    if (state.cacheDeletionsPending) {
      state.cacheDeletionsPending = false
      return {
        type: 'expected_deletion',
        key,
        previousCacheReadTokens,
        cacheReadTokens: input.cacheReadTokens,
        complete: () => {
          state.pendingChanges = null
        },
      }
    }

    const tokenDrop = previousCacheReadTokens - input.cacheReadTokens
    if (
      input.cacheReadTokens >= previousCacheReadTokens * 0.95 ||
      tokenDrop < MIN_CACHE_MISS_TOKENS
    ) {
      state.pendingChanges = null
      return { type: 'none' }
    }

    const reasonParts: string[] = []
    if (changes?.modelChanged) {
      reasonParts.push(
        `model changed (${changes.previousModel} → ${changes.newModel})`,
      )
    }
    if (changes?.systemPromptChanged) {
      const characterInfo =
        changes.systemCharDelta === 0
          ? ''
          : changes.systemCharDelta > 0
            ? ` (+${changes.systemCharDelta} chars)`
            : ` (${changes.systemCharDelta} chars)`
      reasonParts.push(`system prompt changed${characterInfo}`)
    }
    if (changes?.toolSchemasChanged) {
      const toolDifference =
        changes.addedToolCount > 0 || changes.removedToolCount > 0
          ? ` (+${changes.addedToolCount}/-${changes.removedToolCount} tools)`
          : ' (tool prompt/schema changed, same tool set)'
      reasonParts.push(`tools changed${toolDifference}`)
    }
    if (changes?.fastModeChanged) reasonParts.push('fast mode toggled')
    if (changes?.globalCacheStrategyChanged) {
      reasonParts.push(
        `global cache strategy changed (${changes.prevGlobalCacheStrategy || 'none'} → ${changes.newGlobalCacheStrategy || 'none'})`,
      )
    }
    if (
      changes?.cacheControlChanged &&
      !changes.globalCacheStrategyChanged &&
      !changes.systemPromptChanged
    ) {
      reasonParts.push('cache_control changed (scope or TTL)')
    }
    if (changes?.betasChanged) {
      const added = changes.addedBetas.length
        ? `+${changes.addedBetas.join(',')}`
        : ''
      const removed = changes.removedBetas.length
        ? `-${changes.removedBetas.join(',')}`
        : ''
      const difference = [added, removed].filter(Boolean).join(' ')
      reasonParts.push(
        `betas changed${difference ? ` (${difference})` : ''}`,
      )
    }
    if (changes?.autoModeChanged) reasonParts.push('auto mode toggled')
    if (changes?.overageChanged) {
      reasonParts.push('overage state changed (TTL latched, no flip)')
    }
    if (changes?.cachedMCChanged) {
      reasonParts.push('cached microcompact toggled')
    }
    if (changes?.effortChanged) {
      reasonParts.push(
        `effort changed (${changes.prevEffortValue || 'default'} → ${changes.newEffortValue || 'default'})`,
      )
    }
    if (changes?.extraBodyChanged) {
      reasonParts.push('extra body params changed')
    }

    const lastAssistantMsgOver5minAgo =
      timeSinceLastAssistantMsg !== null &&
      timeSinceLastAssistantMsg > CACHE_TTL_5MIN_MS
    const lastAssistantMsgOver1hAgo =
      timeSinceLastAssistantMsg !== null &&
      timeSinceLastAssistantMsg > CACHE_TTL_1HOUR_MS
    const reason =
      reasonParts.length > 0
        ? reasonParts.join(', ')
        : lastAssistantMsgOver1hAgo
          ? 'possible 1h TTL expiry (prompt unchanged)'
          : lastAssistantMsgOver5minAgo
            ? 'possible 5min TTL expiry (prompt unchanged)'
            : timeSinceLastAssistantMsg !== null
              ? 'likely server-side (prompt unchanged, <5min gap)'
              : 'unknown cause'

    return {
      type: 'break',
      key,
      reason,
      telemetry: {
        systemPromptChanged: changes?.systemPromptChanged ?? false,
        toolSchemasChanged: changes?.toolSchemasChanged ?? false,
        modelChanged: changes?.modelChanged ?? false,
        fastModeChanged: changes?.fastModeChanged ?? false,
        cacheControlChanged: changes?.cacheControlChanged ?? false,
        globalCacheStrategyChanged:
          changes?.globalCacheStrategyChanged ?? false,
        betasChanged: changes?.betasChanged ?? false,
        autoModeChanged: changes?.autoModeChanged ?? false,
        overageChanged: changes?.overageChanged ?? false,
        cachedMCChanged: changes?.cachedMCChanged ?? false,
        effortChanged: changes?.effortChanged ?? false,
        extraBodyChanged: changes?.extraBodyChanged ?? false,
        addedToolCount: changes?.addedToolCount ?? 0,
        removedToolCount: changes?.removedToolCount ?? 0,
        systemCharDelta: changes?.systemCharDelta ?? 0,
        addedTools: (changes?.addedTools ?? [])
          .map(sanitizeToolName)
          .join(','),
        removedTools: (changes?.removedTools ?? [])
          .map(sanitizeToolName)
          .join(','),
        changedToolSchemas: (changes?.changedToolSchemas ?? [])
          .map(sanitizeToolName)
          .join(','),
        addedBetas: (changes?.addedBetas ?? []).join(','),
        removedBetas: (changes?.removedBetas ?? []).join(','),
        prevGlobalCacheStrategy:
          changes?.prevGlobalCacheStrategy ?? '',
        newGlobalCacheStrategy:
          changes?.newGlobalCacheStrategy ?? '',
        callNumber: state.callCount,
        prevCacheReadTokens: previousCacheReadTokens,
        cacheReadTokens: input.cacheReadTokens,
        cacheCreationTokens: input.cacheCreationTokens,
        timeSinceLastAssistantMsg:
          timeSinceLastAssistantMsg ?? -1,
        lastAssistantMsgOver5minAgo,
        lastAssistantMsgOver1hAgo,
        requestId: input.requestId ?? '',
      },
      callNumber: state.callCount,
      previousCacheReadTokens,
      cacheReadTokens: input.cacheReadTokens,
      cacheCreationTokens: input.cacheCreationTokens,
      buildPreviousContent: changes?.buildPrevDiffableContent,
      buildCurrentContent: changes
        ? () => state.buildDiffableContent()
        : undefined,
      complete: () => {
        state.pendingChanges = null
      },
    }
  }

  function notifyCacheDeletion(
    querySource: string,
    agentId?: string,
  ): void {
    const key = getTrackingKey(querySource, agentId)
    const state = key ? previousStateBySource.get(key) : undefined
    if (state) state.cacheDeletionsPending = true
  }

  function notifyCompaction(
    querySource: string,
    agentId?: string,
  ): void {
    const key = getTrackingKey(querySource, agentId)
    const state = key ? previousStateBySource.get(key) : undefined
    if (state) state.prevCacheReadTokens = null
  }

  function cleanupAgentTracking(agentId: string): void {
    previousStateBySource.delete(agentId)
  }

  function resetPromptCacheBreakDetection(): void {
    previousStateBySource.clear()
  }

  return {
    recordPromptState,
    checkResponseForCacheBreak,
    notifyCacheDeletion,
    notifyCompaction,
    cleanupAgentTracking,
    resetPromptCacheBreakDetection,
  }
}

export type PromptCacheBreakTracker = ReturnType<
  typeof createPromptCacheBreakTracker
>
