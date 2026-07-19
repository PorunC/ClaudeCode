import type { Message } from '../../types/message.js'

export type TeamContextAttachment = {
  type: 'team_context'
  agentId: string
  agentName: string
  teamName: string
  teamConfigPath: string
  taskListPath: string
}

export type TeamContextAttachmentDependencies = Readonly<{
  getTeamName(): string | null | undefined
  getAgentId(): string | null | undefined
  getAgentName(): string | null | undefined
  getConfigDir(): string
}>

/** Project first-turn team context without reading files or mutating state. */
export function getTeamContextAttachment(
  messages: readonly Message[],
  dependencies: TeamContextAttachmentDependencies,
): TeamContextAttachment[] {
  const teamName = dependencies.getTeamName()
  const agentId = dependencies.getAgentId()
  const agentName = dependencies.getAgentName()

  if (!teamName || !agentId) return []
  if (messages.some(message => message.type === 'assistant')) return []

  const configDir = dependencies.getConfigDir()
  return [
    {
      type: 'team_context',
      agentId,
      agentName: agentName || agentId,
      teamName,
      teamConfigPath: `${configDir}/teams/${teamName}/config.json`,
      taskListPath: `${configDir}/tasks/${teamName}/`,
    },
  ]
}
