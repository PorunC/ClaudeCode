export type AsyncHookProcessStatus =
  | 'running'
  | 'backgrounded'
  | 'completed'
  | 'killed'

export type AsyncHookProcessPort = {
  status: AsyncHookProcessStatus
  result: Promise<{ code: number }>
  kill(): void
  cleanup(): void
}

export type AsyncHookOutput = {
  stdout: string
  stderr: string
}

export type PendingAsyncHook<Process, Event> = {
  processId: string
  hookId: string
  hookName: string
  hookEvent: Event
  toolName?: string
  pluginId?: string
  startTime: number
  timeout: number
  command: string
  responseAttachmentSent: boolean
  shellCommand?: Process
  stopProgressInterval(): void
}

export type RegisterPendingAsyncHookInput<
  Process,
  AsyncResponse,
  Event,
> = {
  processId: string
  hookId: string
  asyncResponse: AsyncResponse
  hookName: string
  hookEvent: Event
  command: string
  shellCommand: Process
  toolName?: string
  pluginId?: string
}

export type AsyncHookResponse<SyncResponse, Event> = {
  processId: string
  response: SyncResponse
  hookName: string
  hookEvent: Event
  toolName?: string
  pluginId?: string
  stdout: string
  stderr: string
  exitCode?: number
}

export type AsyncHookRegistryDependencies<Process, Event> = Readonly<{
  readOutput(process: Process): Promise<AsyncHookOutput>
  startProgress(input: {
    hookId: string
    hookName: string
    hookEvent: Event
    getOutput(): Promise<AsyncHookOutput & { output: string }>
  }): () => void
  emitResponse(input: {
    hookId: string
    hookName: string
    hookEvent: Event
    output: string
    stdout: string
    stderr: string
    exitCode: number
    outcome: 'success' | 'error' | 'cancelled'
  }): void
  invalidateSessionEnvironment(): void
  parseJson(value: string): unknown
  stringifyJson(value: unknown): string
  log(message: string, options?: { level: 'error' }): void
  now(): number
}>

export type AsyncHookRegistry<Process, AsyncResponse, SyncResponse, Event> = {
  registerPendingAsyncHook(
    input: RegisterPendingAsyncHookInput<Process, AsyncResponse, Event>,
  ): void
  getPendingAsyncHooks(): PendingAsyncHook<Process, Event>[]
  checkForAsyncHookResponses(): Promise<
    AsyncHookResponse<SyncResponse, Event>[]
  >
  removeDeliveredAsyncHooks(processIds: string[]): void
  finalizePendingAsyncHooks(): Promise<void>
  clearAllAsyncHooks(): void
}

/** Own the state and lifecycle of background hook processes. */
export function createAsyncHookRegistry<
  Process extends AsyncHookProcessPort,
  AsyncResponse extends { asyncTimeout?: number },
  SyncResponse,
  Event extends string,
>(
  dependencies: AsyncHookRegistryDependencies<Process, Event>,
): AsyncHookRegistry<Process, AsyncResponse, SyncResponse, Event> {
  const pendingHooks = new Map<string, PendingAsyncHook<Process, Event>>()

  async function readOutput(process?: Process): Promise<AsyncHookOutput> {
    return process
      ? dependencies.readOutput(process)
      : { stdout: '', stderr: '' }
  }

  async function finalizeHook(
    hook: PendingAsyncHook<Process, Event>,
    exitCode: number,
    outcome: 'success' | 'error' | 'cancelled',
  ): Promise<void> {
    hook.stopProgressInterval()
    const { stdout, stderr } = await readOutput(hook.shellCommand)
    hook.shellCommand?.cleanup()
    dependencies.emitResponse({
      hookId: hook.hookId,
      hookName: hook.hookName,
      hookEvent: hook.hookEvent,
      output: stdout + stderr,
      stdout,
      stderr,
      exitCode,
      outcome,
    })
  }

  function registerPendingAsyncHook({
    processId,
    hookId,
    asyncResponse,
    hookName,
    hookEvent,
    command,
    shellCommand,
    toolName,
    pluginId,
  }: RegisterPendingAsyncHookInput<Process, AsyncResponse, Event>): void {
    const timeout = asyncResponse.asyncTimeout || 15000
    dependencies.log(
      `Hooks: Registering async hook ${processId} (${hookName}) with timeout ${timeout}ms`,
    )
    const stopProgressInterval = dependencies.startProgress({
      hookId,
      hookName,
      hookEvent,
      getOutput: async () => {
        const currentProcess = pendingHooks.get(processId)?.shellCommand
        const { stdout, stderr } = await readOutput(currentProcess)
        return { stdout, stderr, output: stdout + stderr }
      },
    })
    pendingHooks.set(processId, {
      processId,
      hookId,
      hookName,
      hookEvent,
      toolName,
      pluginId,
      command,
      startTime: dependencies.now(),
      timeout,
      responseAttachmentSent: false,
      shellCommand,
      stopProgressInterval,
    })
  }

  function getPendingAsyncHooks(): PendingAsyncHook<Process, Event>[] {
    return Array.from(pendingHooks.values()).filter(
      hook => !hook.responseAttachmentSent,
    )
  }

  async function checkForAsyncHookResponses(): Promise<
    AsyncHookResponse<SyncResponse, Event>[]
  > {
    const responses: AsyncHookResponse<SyncResponse, Event>[] = []
    dependencies.log(
      `Hooks: Found ${pendingHooks.size} total hooks in registry`,
    )

    const hooks = Array.from(pendingHooks.values())
    const settled = await Promise.allSettled(
      hooks.map(async hook => {
        const { stdout, stderr } = await readOutput(hook.shellCommand)
        dependencies.log(
          `Hooks: Checking hook ${hook.processId} (${hook.hookName}) - attachmentSent: ${hook.responseAttachmentSent}, stdout length: ${stdout.length}`,
        )

        if (!hook.shellCommand) {
          dependencies.log(
            `Hooks: Hook ${hook.processId} has no shell command, removing from registry`,
          )
          hook.stopProgressInterval()
          return { type: 'remove' as const, processId: hook.processId }
        }

        dependencies.log(`Hooks: Hook shell status ${hook.shellCommand.status}`)

        if (hook.shellCommand.status === 'killed') {
          dependencies.log(
            `Hooks: Hook ${hook.processId} is ${hook.shellCommand.status}, removing from registry`,
          )
          hook.stopProgressInterval()
          hook.shellCommand.cleanup()
          return { type: 'remove' as const, processId: hook.processId }
        }

        if (hook.shellCommand.status !== 'completed') {
          return { type: 'skip' as const }
        }

        if (hook.responseAttachmentSent || !stdout.trim()) {
          dependencies.log(
            `Hooks: Skipping hook ${hook.processId} - already delivered/sent or no stdout`,
          )
          hook.stopProgressInterval()
          return { type: 'remove' as const, processId: hook.processId }
        }

        const lines = stdout.split('\n')
        dependencies.log(
          `Hooks: Processing ${lines.length} lines of stdout for ${hook.processId}`,
        )

        const result = await hook.shellCommand.result
        const exitCode = result.code
        let response = {} as SyncResponse
        for (const line of lines) {
          const trimmed = line.trim()
          if (!trimmed.startsWith('{')) continue

          dependencies.log(
            `Hooks: Found JSON line: ${trimmed.substring(0, 100)}...`,
          )
          try {
            const parsed = dependencies.parseJson(trimmed)
            if (!('async' in (parsed as object))) {
              dependencies.log(
                `Hooks: Found sync response from ${hook.processId}: ${dependencies.stringifyJson(parsed)}`,
              )
              response = parsed as SyncResponse
              break
            }
          } catch {
            dependencies.log(
              `Hooks: Failed to parse JSON from ${hook.processId}: ${trimmed}`,
            )
          }
        }

        hook.responseAttachmentSent = true
        await finalizeHook(
          hook,
          exitCode,
          exitCode === 0 ? 'success' : 'error',
        )

        return {
          type: 'response' as const,
          processId: hook.processId,
          isSessionStart: hook.hookEvent === 'SessionStart',
          payload: {
            processId: hook.processId,
            response,
            hookName: hook.hookName,
            hookEvent: hook.hookEvent,
            toolName: hook.toolName,
            pluginId: hook.pluginId,
            stdout,
            stderr,
            exitCode,
          },
        }
      }),
    )

    let sessionStartCompleted = false
    for (const item of settled) {
      if (item.status !== 'fulfilled') {
        dependencies.log(
          `Hooks: checkForAsyncHookResponses callback rejected: ${item.reason}`,
          { level: 'error' },
        )
        continue
      }

      const result = item.value
      if (result.type === 'remove') {
        pendingHooks.delete(result.processId)
      } else if (result.type === 'response') {
        responses.push(result.payload)
        pendingHooks.delete(result.processId)
        if (result.isSessionStart) sessionStartCompleted = true
      }
    }

    if (sessionStartCompleted) {
      dependencies.log(
        'Invalidating session env cache after SessionStart hook completed',
      )
      dependencies.invalidateSessionEnvironment()
    }

    dependencies.log(
      `Hooks: checkForNewResponses returning ${responses.length} responses`,
    )
    return responses
  }

  function removeDeliveredAsyncHooks(processIds: string[]): void {
    for (const processId of processIds) {
      const hook = pendingHooks.get(processId)
      if (hook && hook.responseAttachmentSent) {
        dependencies.log(`Hooks: Removing delivered hook ${processId}`)
        hook.stopProgressInterval()
        pendingHooks.delete(processId)
      }
    }
  }

  async function finalizePendingAsyncHooks(): Promise<void> {
    const hooks = Array.from(pendingHooks.values())
    await Promise.all(
      hooks.map(async hook => {
        if (hook.shellCommand?.status === 'completed') {
          const result = await hook.shellCommand.result
          await finalizeHook(
            hook,
            result.code,
            result.code === 0 ? 'success' : 'error',
          )
        } else {
          if (hook.shellCommand && hook.shellCommand.status !== 'killed') {
            hook.shellCommand.kill()
          }
          await finalizeHook(hook, 1, 'cancelled')
        }
      }),
    )
    pendingHooks.clear()
  }

  function clearAllAsyncHooks(): void {
    for (const hook of pendingHooks.values()) {
      hook.stopProgressInterval()
    }
    pendingHooks.clear()
  }

  return {
    registerPendingAsyncHook,
    getPendingAsyncHooks,
    checkForAsyncHookResponses,
    removeDeliveredAsyncHooks,
    finalizePendingAsyncHooks,
    clearAllAsyncHooks,
  }
}
