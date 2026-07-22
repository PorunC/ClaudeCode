export type RemoteControlSystemInitCommand = Readonly<{
  name: string
  userInvocable?: boolean
}>

export type RemoteControlSystemInitAgent = Readonly<{
  agentType: string
}>

export type RemoteControlSystemInitSnapshot<
  Command extends RemoteControlSystemInitCommand = RemoteControlSystemInitCommand,
  Agent extends RemoteControlSystemInitAgent = RemoteControlSystemInitAgent,
> = Readonly<{
  model: string
  permissionMode: string
  commands: readonly Command[]
  agents: readonly Agent[]
  fastMode: boolean | undefined
}>

export type RemoteControlSystemInitRequest<
  Command extends RemoteControlSystemInitCommand,
  Agent extends RemoteControlSystemInitAgent,
  Target,
> = Readonly<{
  isCancelled(): boolean
  readSnapshot(): RemoteControlSystemInitSnapshot<Command, Agent>
  getTarget(): Target | null
}>

export type RemoteControlSystemInitPublisher<
  Command extends RemoteControlSystemInitCommand,
  Agent extends RemoteControlSystemInitAgent,
  Target,
> = (
  request: RemoteControlSystemInitRequest<Command, Agent, Target>,
) => void

export type RemoteControlSystemInitMetadata<
  Command extends RemoteControlSystemInitCommand = RemoteControlSystemInitCommand,
  Agent extends RemoteControlSystemInitAgent = RemoteControlSystemInitAgent,
  Skill extends RemoteControlSystemInitCommand = RemoteControlSystemInitCommand,
> = Readonly<{
  tools: readonly []
  mcpClients: readonly []
  model: string
  permissionMode: string
  commands: readonly Command[]
  agents: readonly Agent[]
  skills: readonly Skill[]
  plugins: readonly []
  fastMode: boolean | undefined
}>

export type RemoteControlSystemInitDependencies<
  Command extends RemoteControlSystemInitCommand,
  Agent extends RemoteControlSystemInitAgent,
  Target,
  Skill extends RemoteControlSystemInitCommand,
  Message,
> = Readonly<{
  loadSkills(): Promise<readonly Skill[]>
  isCommandSafe(command: Command): boolean
  buildMessage(
    metadata: RemoteControlSystemInitMetadata<Command, Agent, Skill>,
  ): Message
  sendMessage(target: Target, message: Message): void
  onError(error: unknown): void
}>

/** Publish privacy-filtered session metadata after an interactive connection. */
export async function publishRemoteControlSystemInit<
  Command extends RemoteControlSystemInitCommand,
  Agent extends RemoteControlSystemInitAgent,
  Target,
  Skill extends RemoteControlSystemInitCommand,
  Message,
>(
  request: RemoteControlSystemInitRequest<Command, Agent, Target>,
  dependencies: RemoteControlSystemInitDependencies<
    Command,
    Agent,
    Target,
    Skill,
    Message
  >,
): Promise<void> {
  try {
    const skills = await dependencies.loadSkills()
    if (request.isCancelled()) return

    const snapshot = request.readSnapshot()
    const target = request.getTarget()
    if (target === null) return

    const message = dependencies.buildMessage({
      // Remote Control persists these messages remotely. Keep local tool,
      // integration, and plugin-path details out of this channel.
      tools: [],
      mcpClients: [],
      model: snapshot.model,
      permissionMode: snapshot.permissionMode,
      commands: snapshot.commands.filter(dependencies.isCommandSafe),
      agents: snapshot.agents,
      skills,
      plugins: [],
      fastMode: snapshot.fastMode,
    })
    dependencies.sendMessage(target, message)
  } catch (error) {
    dependencies.onError(error)
  }
}
