import {
  aggregateMailboxMessages,
  type MailboxMessage,
} from '../../domain/teammates/mailboxMessages.js'

export type MailboxInboxMessage = MailboxMessage & {
  id: string
}

export type MailboxTeamContext = Readonly<{
  teammates: Readonly<Record<string, { name: string }>>
}>

export type TeammateMailboxAttachment = {
  type: 'teammate_mailbox'
  messages: MailboxMessage[]
}

export type TeammateMailboxAttachmentInput = Readonly<{
  enabled: boolean
  envAgentName?: string
  teamName?: string
  teamLead: boolean
  leadAgentName?: string
  viewedTeammateAgentName?: string
  inProcessTeammate: boolean
  teamContext?: MailboxTeamContext
  pendingInboxMessages: readonly MailboxInboxMessage[]
}>

export type TeammateMailboxAttachmentDependencies = Readonly<{
  readUnreadMessages(
    agentName: string,
    teamName?: string,
  ): Promise<readonly MailboxMessage[]>
  isStructuredProtocolMessage(messageText: string): boolean
  isIdleNotification(messageText: string): { from: string } | null
  markMessagesAsReadByPredicate(
    agentName: string,
    predicate: (message: MailboxMessage) => boolean,
    teamName?: string,
  ): Promise<void>
  isShutdownApproved(messageText: string): { from: string } | null
  removeTeammateFromTeamFile(
    teamName: string,
    identifier: { agentId?: string; name?: string },
  ): void
  unassignTeammateTasks(
    teamName: string,
    teammateId: string,
    teammateName: string,
    reason: 'shutdown',
  ): Promise<unknown>
  removeTeammateFromState(teammateId: string): void
  markInboxMessagesProcessed(messageIds: readonly string[]): void
  logDebug(message: string): void
}>

/** Collect mailbox messages and coordinate their post-delivery state changes. */
export async function getTeammateMailboxAttachments(
  input: TeammateMailboxAttachmentInput,
  dependencies: TeammateMailboxAttachmentDependencies,
): Promise<TeammateMailboxAttachment[]> {
  if (!input.enabled) return []

  let agentName = input.viewedTeammateAgentName ?? input.envAgentName
  if (!agentName && input.teamLead && input.teamContext) {
    const leadAgentName = input.leadAgentName
    agentName =
      (leadAgentName && leadAgentName.length > 0
        ? leadAgentName
        : undefined) || 'team-lead'
  }

  dependencies.logDebug(
    `[SwarmMailbox] getTeammateMailboxAttachments called: envAgentName=${input.envAgentName}, isTeamLead=${input.teamLead}, resolved agentName=${agentName}, teamName=${input.teamName}`,
  )

  if (!agentName) {
    dependencies.logDebug(
      '[SwarmMailbox] Not checking inbox - not in a swarm or team lead',
    )
    return []
  }

  dependencies.logDebug(
    `[SwarmMailbox] Checking inbox for agent="${agentName}" team="${input.teamName || 'default'}"`,
  )

  const allUnreadMessages = await dependencies.readUnreadMessages(
    agentName,
    input.teamName,
  )
  const unreadMessages = allUnreadMessages.filter(
    message => !dependencies.isStructuredProtocolMessage(message.text),
  )
  dependencies.logDebug(
    `[MailboxBridge] Found ${allUnreadMessages.length} unread message(s) for "${agentName}" (${allUnreadMessages.length - unreadMessages.length} structured protocol messages filtered out)`,
  )

  const pendingInboxMessages =
    input.viewedTeammateAgentName || input.inProcessTeammate
      ? []
      : input.pendingInboxMessages
  dependencies.logDebug(
    `[SwarmMailbox] Found ${pendingInboxMessages.length} pending message(s) in AppState.inbox`,
  )

  const mailboxAggregation = aggregateMailboxMessages(
    [...unreadMessages, ...pendingInboxMessages],
    dependencies.isIdleNotification,
  )
  const allMessages = mailboxAggregation.messages
  if (mailboxAggregation.collapsedIdleNotifications > 0) {
    dependencies.logDebug(
      `[SwarmMailbox] Collapsed ${mailboxAggregation.collapsedIdleNotifications} duplicate idle notification(s)`,
    )
  }

  if (allMessages.length === 0) {
    dependencies.logDebug('[SwarmMailbox] No messages to deliver, returning empty')
    return []
  }

  dependencies.logDebug(
    `[SwarmMailbox] Returning ${allMessages.length} message(s) as attachment for "${agentName}" (${unreadMessages.length} from file, ${pendingInboxMessages.length} from AppState, after dedup)`,
  )

  const attachment: TeammateMailboxAttachment[] = [
    {
      type: 'teammate_mailbox',
      messages: allMessages,
    },
  ]

  if (unreadMessages.length > 0) {
    await dependencies.markMessagesAsReadByPredicate(
      agentName,
      message => !dependencies.isStructuredProtocolMessage(message.text),
      input.teamName,
    )
    dependencies.logDebug(
      `[MailboxBridge] marked ${unreadMessages.length} non-structured message(s) as read for agent="${agentName}" team="${input.teamName || 'default'}"`,
    )
  }

  if (input.teamLead && input.teamName) {
    for (const message of allMessages) {
      const shutdownApproval = dependencies.isShutdownApproved(message.text)
      if (!shutdownApproval) continue

      const teammateToRemove = shutdownApproval.from
      dependencies.logDebug(
        `[SwarmMailbox] Processing shutdown_approved from ${teammateToRemove}`,
      )

      const teammateId = input.teamContext
        ? Object.entries(input.teamContext.teammates).find(
            ([, teammate]) => teammate.name === teammateToRemove,
          )?.[0]
        : undefined

      if (!teammateId) continue

      dependencies.removeTeammateFromTeamFile(input.teamName, {
        agentId: teammateId,
        name: teammateToRemove,
      })
      dependencies.logDebug(
        `[SwarmMailbox] Removed ${teammateToRemove} from team file`,
      )

      await dependencies.unassignTeammateTasks(
        input.teamName,
        teammateId,
        teammateToRemove,
        'shutdown',
      )
      dependencies.removeTeammateFromState(teammateId)
    }
  }

  if (pendingInboxMessages.length > 0) {
    dependencies.markInboxMessagesProcessed(
      pendingInboxMessages.map(message => message.id),
    )
  }

  return attachment
}
