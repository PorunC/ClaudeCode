export type ExitSessionDependencies = {
  backgroundSessionsEnabled: boolean
  isBackgroundSession(): boolean
  isWorktreeSessionActive(): boolean
  detachBackgroundClient(): void
  getGoodbyeMessage(): string
  shutdown(exitCode: 0, reason: 'prompt_input_exit'): Promise<void>
}

export type ExitSessionInput = {
  completeCommand(message?: string): void
}

export type CompleteSessionExit = (resultMessage?: string) => Promise<void>

export type ExitSessionResult =
  | { kind: 'completed' }
  | {
      kind: 'worktree-exit-required'
      completeExit: CompleteSessionExit
    }

export type ExitSessionUseCase = (
  input: ExitSessionInput,
) => Promise<ExitSessionResult>

/** Coordinate session exit while keeping terminal, process, and UI I/O behind ports. */
export async function requestSessionExit(
  dependencies: ExitSessionDependencies,
  input: ExitSessionInput,
): Promise<ExitSessionResult> {
  // Background REPLs stay alive so a later attach can reconnect to them.
  if (
    dependencies.backgroundSessionsEnabled &&
    dependencies.isBackgroundSession()
  ) {
    input.completeCommand()
    dependencies.detachBackgroundClient()
    return { kind: 'completed' }
  }

  const completeExit: CompleteSessionExit = async resultMessage => {
    input.completeCommand(
      resultMessage ?? dependencies.getGoodbyeMessage(),
    )
    await dependencies.shutdown(0, 'prompt_input_exit')
  }

  if (dependencies.isWorktreeSessionActive()) {
    return { kind: 'worktree-exit-required', completeExit }
  }

  await completeExit()
  return { kind: 'completed' }
}
