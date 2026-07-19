export type MailboxMessage = {
  from: string
  text: string
  timestamp: string
  color?: string
  summary?: string
}

export type MailboxMessageAggregation = {
  messages: MailboxMessage[]
  collapsedIdleNotifications: number
}

/**
 * Deduplicate mailbox races and keep only the newest idle notification per
 * sender. The parser is injected so this rule stays independent of JSON or I/O.
 */
export function aggregateMailboxMessages(
  messages: readonly MailboxMessage[],
  parseIdleNotification: (text: string) => { from: string } | null,
): MailboxMessageAggregation {
  const seen = new Set<string>()
  let aggregated: MailboxMessage[] = []

  for (const message of messages) {
    const key = `${message.from}|${message.timestamp}|${message.text.slice(0, 100)}`
    if (seen.has(key)) continue
    seen.add(key)
    aggregated.push({
      from: message.from,
      text: message.text,
      timestamp: message.timestamp,
      color: message.color,
      summary: message.summary,
    })
  }

  const idleAgentByIndex = new Map<number, string>()
  const latestIdleByAgent = new Map<string, number>()
  for (let index = 0; index < aggregated.length; index++) {
    const idle = parseIdleNotification(aggregated[index]!.text)
    if (idle) {
      idleAgentByIndex.set(index, idle.from)
      latestIdleByAgent.set(idle.from, index)
    }
  }

  if (idleAgentByIndex.size <= latestIdleByAgent.size) {
    return { messages: aggregated, collapsedIdleNotifications: 0 }
  }

  const beforeCount = aggregated.length
  aggregated = aggregated.filter((_message, index) => {
    const agent = idleAgentByIndex.get(index)
    return agent === undefined || latestIdleByAgent.get(agent) === index
  })

  return {
    messages: aggregated,
    collapsedIdleNotifications: beforeCount - aggregated.length,
  }
}
