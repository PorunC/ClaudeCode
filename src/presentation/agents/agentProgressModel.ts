export type AgentProgressContent = {
  type: string
  id?: string
  name?: string
  tool_use_id?: string
  [key: string]: unknown
}

export type AgentProgressUsage = {
  cache_creation_input_tokens?: number
  cache_read_input_tokens?: number
  input_tokens: number
  output_tokens: number
}

export type AgentProgressMessage = {
  type: string
  message: {
    content: AgentProgressContent[]
    usage?: AgentProgressUsage
    [key: string]: unknown
  }
  [key: string]: unknown
}

export type AgentProgressData = {
  message: AgentProgressMessage
  prompt?: string
  agentId?: string
  [key: string]: unknown
}

export type AgentProgressEnvelope = {
  uuid?: string
  data?: unknown
  [key: string]: unknown
}

export type AgentProgressWithMessage<
  T extends AgentProgressEnvelope = AgentProgressEnvelope,
> = T & { data: AgentProgressData }

export type AgentToolUseBlock = AgentProgressContent & {
  type: 'tool_use'
  id: string
  name: string
}

export type AgentSearchReadInfo = {
  isSearch: boolean
  isRead: boolean
  isREPL: boolean
}

export type AgentProgressSummary = {
  type: 'summary'
  searchCount: number
  readCount: number
  replCount: number
  uuid: string
  isActive: boolean
}

export type AgentProcessedProgress<
  T extends AgentProgressEnvelope = AgentProgressEnvelope,
> =
  | { type: 'original'; message: AgentProgressWithMessage<T> }
  | AgentProgressSummary

export type AgentProgressStats = {
  toolUseCount: number
  tokens: number | null
}

export function hasAgentProgressMessage(
  data: unknown,
): data is AgentProgressData {
  if (typeof data !== 'object' || data === null || !('message' in data)) {
    return false
  }
  const message = (data as { message?: unknown }).message
  return (
    message !== null &&
    typeof message === 'object' &&
    'type' in message
  )
}

export function processAgentProgressMessages<
  T extends AgentProgressEnvelope,
>(
  messages: T[],
  options: {
    isAnt: boolean
    isAgentRunning: boolean
    classify(
      message: AgentProgressWithMessage<T>,
      toolUseByID: ReadonlyMap<string, AgentToolUseBlock>,
    ): AgentSearchReadInfo | null
  },
): AgentProcessedProgress<T>[] {
  const agentMessages = messages.filter(
    (message): message is AgentProgressWithMessage<T> =>
      hasAgentProgressMessage(message.data),
  )

  if (!options.isAnt) {
    return agentMessages
      .filter(message => message.data.message.type !== 'user')
      .map(message => ({ type: 'original', message }))
  }

  const result: AgentProcessedProgress<T>[] = []
  let currentGroup: {
    searchCount: number
    readCount: number
    replCount: number
    startUuid: string | undefined
  } | null = null

  function flushGroup(isActive: boolean): void {
    if (
      currentGroup &&
      (currentGroup.searchCount > 0 ||
        currentGroup.readCount > 0 ||
        currentGroup.replCount > 0)
    ) {
      result.push({
        type: 'summary',
        searchCount: currentGroup.searchCount,
        readCount: currentGroup.readCount,
        replCount: currentGroup.replCount,
        uuid: `summary-${currentGroup.startUuid}`,
        isActive,
      })
    }
    currentGroup = null
  }

  const toolUseByID = new Map<string, AgentToolUseBlock>()
  for (const message of agentMessages) {
    if (message.data.message.type === 'assistant') {
      for (const content of message.data.message.message.content) {
        if (content.type === 'tool_use') {
          toolUseByID.set(content.id as string, content as AgentToolUseBlock)
        }
      }
    }

    const info = options.classify(message, toolUseByID)
    if (info && (info.isSearch || info.isRead || info.isREPL)) {
      currentGroup ??= {
        searchCount: 0,
        readCount: 0,
        replCount: 0,
        startUuid: message.uuid,
      }
      if (message.data.message.type === 'user') {
        if (info.isSearch) currentGroup.searchCount++
        else if (info.isREPL) currentGroup.replCount++
        else if (info.isRead) currentGroup.readCount++
      }
      continue
    }

    flushGroup(false)
    if (message.data.message.type !== 'user') {
      result.push({ type: 'original', message })
    }
  }

  flushGroup(options.isAgentRunning)
  return result
}

export function countHiddenAgentToolUses<
  T extends AgentProgressEnvelope,
>(messages: AgentProcessedProgress<T>[]): number {
  let count = 0
  for (const message of messages) {
    if (message.type === 'summary') {
      if (message.searchCount + message.readCount + message.replCount > 0) {
        count++
      }
      continue
    }
    if (
      message.message.data.message.message.content.some(
        content => content.type === 'tool_use',
      )
    ) {
      count++
    }
  }
  return count
}

export function calculateRunningAgentStats(
  messages: AgentProgressEnvelope[],
): AgentProgressStats {
  return calculateAgentProgressStats(messages, message =>
    message.message.content.some(content => content.type === 'tool_use'),
  )
}

export function calculateCompletedAgentStats(
  messages: AgentProgressEnvelope[],
): AgentProgressStats {
  return calculateAgentProgressStats(
    messages,
    message =>
      message.type === 'user' &&
      message.message.content.some(content => content.type === 'tool_result'),
  )
}

function calculateAgentProgressStats(
  messages: AgentProgressEnvelope[],
  countsAsToolUse: (message: AgentProgressMessage) => boolean,
): AgentProgressStats {
  let toolUseCount = 0
  let latestAssistant: AgentProgressMessage | undefined
  for (const envelope of messages) {
    if (!hasAgentProgressMessage(envelope.data)) continue
    const message = envelope.data.message
    if (countsAsToolUse(message)) toolUseCount++
    if (message.type === 'assistant') latestAssistant = message
  }

  const usage = latestAssistant?.message.usage
  const tokens = usage
    ? (usage.cache_creation_input_tokens ?? 0) +
      (usage.cache_read_input_tokens ?? 0) +
      usage.input_tokens +
      usage.output_tokens
    : null
  return { toolUseCount, tokens }
}
