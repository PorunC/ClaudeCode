export type HookBackgroundProcessPort = {
  background(processId: string): boolean
  result: Promise<{ code: number }>
  cleanup(): void
}

export type HookBackgroundOutput = {
  stdout: string
  stderr: string
}

export type HookBackgroundRegistration<Process, AsyncResponse, Event> = {
  processId: string
  hookId: string
  process: Process
  asyncResponse: AsyncResponse
  hookEvent: Event
  hookName: string
  command: string
  pluginId?: string
}

export type HookBackgroundTransferDependencies<
  Process,
  AsyncResponse,
  Event,
> = Readonly<{
  readSettledOutput(process: Process): Promise<HookBackgroundOutput>
  registerPending(
    input: HookBackgroundRegistration<Process, AsyncResponse, Event>,
  ): void
  emitResponse(input: {
    hookId: string
    hookName: string
    hookEvent: Event
    output: string
    stdout: string
    stderr: string
    exitCode: number
    outcome: 'success' | 'error'
  }): void
  enqueueBlockingNotification(message: string): void
}>

export type TransferHookProcessInput<Process, AsyncResponse, Event> = {
  processId: string
  hookId: string
  process: Process
  asyncResponse: AsyncResponse
  hookEvent: Event
  hookName: string
  command: string
  asyncRewake?: boolean
  pluginId?: string
}

/** Transfer a hook process to the async registry or rewake completion flow. */
export function createHookBackgroundTransfer<
  Process extends HookBackgroundProcessPort,
  AsyncResponse,
  Event,
>(
  dependencies: HookBackgroundTransferDependencies<
    Process,
    AsyncResponse,
    Event
  >,
): (input: TransferHookProcessInput<Process, AsyncResponse, Event>) => boolean {
  return ({
    processId,
    hookId,
    process,
    asyncResponse,
    hookEvent,
    hookName,
    command,
    asyncRewake,
    pluginId,
  }) => {
    if (asyncRewake) {
      // Registry backgrounding spills output to disk; rewake keeps pipe output
      // in memory until it can emit the completion event and optional notice.
      void process.result.then(async result => {
        const { stdout, stderr } = await dependencies.readSettledOutput(process)
        process.cleanup()
        dependencies.emitResponse({
          hookId,
          hookName,
          hookEvent,
          output: stdout + stderr,
          stdout,
          stderr,
          exitCode: result.code,
          outcome: result.code === 0 ? 'success' : 'error',
        })
        if (result.code === 2) {
          dependencies.enqueueBlockingNotification(
            `Stop hook blocking error from command "${hookName}": ${stderr || stdout}`,
          )
        }
      })
      return true
    }

    if (!process.background(processId)) return false

    dependencies.registerPending({
      processId,
      hookId,
      process,
      asyncResponse,
      hookEvent,
      hookName,
      command,
      pluginId,
    })
    return true
  }
}
