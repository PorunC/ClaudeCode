export type RemoteAgentEligibility<PreconditionError = unknown> =
  | { eligible: true }
  | { eligible: false; errors: readonly PreconditionError[] }

export type RemoteAgentSession = {
  id: string
  title?: string
}

export type RemoteAgentLaunchResult = {
  status: 'remote_launched'
  taskId: string
  sessionUrl: string
  description: string
  prompt: string
  outputFile: string
}

export type RemoteAgentLaunchDependencies<
  Context,
  PreconditionError = unknown,
> = {
  checkEligibility(): Promise<RemoteAgentEligibility<PreconditionError>>
  formatPreconditionError(error: PreconditionError): string
  createSession(input: {
    initialMessage: string
    description: string
    signal: AbortSignal
    onBundleFail(message: string): void
  }): Promise<RemoteAgentSession | null>
  registerTask(input: {
    remoteTaskType: 'remote-agent'
    session: { id: string; title: string }
    command: string
    context: Context
    toolUseId?: string
  }): { taskId: string; sessionId: string }
  getSessionUrl(sessionId: string): string
  getOutputPath(taskId: string): string
  logLaunch(agentType: string): void
}

export type RemoteAgentLaunchInput<Context> = {
  prompt: string
  description: string
  signal: AbortSignal
  context: Context
  toolUseId?: string
  agentType: string
}

export type RemoteAgentLauncher<Context> = (
  input: RemoteAgentLaunchInput<Context>,
) => Promise<RemoteAgentLaunchResult>

/** Orchestrate remote agent launch without owning CCR or task-framework I/O. */
export async function launchRemoteAgent<Context, PreconditionError = unknown>(
  dependencies: RemoteAgentLaunchDependencies<Context, PreconditionError>,
  input: RemoteAgentLaunchInput<Context>,
): Promise<RemoteAgentLaunchResult> {
  const eligibility = await dependencies.checkEligibility()
  if (!eligibility.eligible) {
    const reasons = eligibility.errors
      .map(dependencies.formatPreconditionError)
      .join('\n')
    throw new Error(`Cannot launch remote agent:\n${reasons}`)
  }

  let bundleFailHint: string | undefined
  const session = await dependencies.createSession({
    initialMessage: input.prompt,
    description: input.description,
    signal: input.signal,
    onBundleFail: message => {
      bundleFailHint = message
    },
  })
  if (!session) {
    throw new Error(bundleFailHint ?? 'Failed to create remote session')
  }

  const { taskId, sessionId } = dependencies.registerTask({
    remoteTaskType: 'remote-agent',
    session: {
      id: session.id,
      title: session.title || input.description,
    },
    command: input.prompt,
    context: input.context,
    toolUseId: input.toolUseId,
  })
  dependencies.logLaunch(input.agentType)

  return {
    status: 'remote_launched',
    taskId,
    sessionUrl: dependencies.getSessionUrl(sessionId),
    description: input.description,
    prompt: input.prompt,
    outputFile: dependencies.getOutputPath(taskId),
  }
}
