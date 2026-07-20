import type {
  HookProcessIOCoordinator,
  HookProcessResult,
} from './hookProcessIO.js'
import type { LaunchHookProcessInput } from './launchHookProcess.js'
import type {
  PrepareHookCommandInput,
  PreparedHookCommand,
} from './prepareHookCommandExecution.js'
import type { RunHookProcessLifecycleInput } from './runHookProcessLifecycle.js'
import type {
  HookBackgroundProcessPort,
  TransferHookProcessInput,
} from './transferHookProcessToBackground.js'

export type CommandHookDefinition = Readonly<{
  command: string
  shell?: string
  timeout?: number
  async?: boolean
  asyncRewake?: boolean
}>

export type CommandHookAsyncResponse = {
  async: true
  asyncTimeout?: number
}

export type ExecuteCommandHookInput<
  Event extends string,
  PromptRequest,
  PromptResponse,
> = {
  hook: CommandHookDefinition
  hookEvent: Event
  hookName: string
  jsonInput: string
  signal: AbortSignal
  hookId: string
  hookIndex?: number
  pluginRoot?: string
  pluginId?: string
  skillRoot?: string
  forceSyncExecution?: boolean
  requestPrompt?: (request: PromptRequest) => Promise<PromptResponse>
}

export type CommandHookExecutionResult = HookProcessResult & {
  backgrounded?: boolean
}

export type ExecuteCommandHookDependencies<
  ChildProcess extends { pid?: number },
  BackgroundProcess extends HookBackgroundProcessPort,
  PromptRequest,
  PromptResponse,
  Event extends string,
> = Readonly<{
  prepareCommand(
    input: PrepareHookCommandInput,
  ): Promise<PreparedHookCommand>
  launchProcess(input: LaunchHookProcessInput): Promise<ChildProcess>
  composeShellCommand(
    child: ChildProcess,
    signal: AbortSignal,
    timeoutMs: number,
  ): BackgroundProcess
  composeProcessIO(
    child: ChildProcess,
  ): HookProcessIOCoordinator<
    PromptRequest,
    PromptResponse,
    CommandHookAsyncResponse
  >
  transferToBackground(
    input: TransferHookProcessInput<
      BackgroundProcess,
      CommandHookAsyncResponse,
      Event
    >,
  ): boolean
  runLifecycle(
    input: RunHookProcessLifecycleInput,
  ): Promise<HookProcessResult>
  log(message: string): void
  now(): number
}>

/** Coordinate one command Hook through its prepared process lifecycle. */
export function createCommandHookExecutor<
  ChildProcess extends { pid?: number },
  BackgroundProcess extends HookBackgroundProcessPort,
  PromptRequest,
  PromptResponse,
  Event extends string,
>(
  dependencies: ExecuteCommandHookDependencies<
    ChildProcess,
    BackgroundProcess,
    PromptRequest,
    PromptResponse,
    Event
  >,
): (
  input: ExecuteCommandHookInput<Event, PromptRequest, PromptResponse>,
) => Promise<CommandHookExecutionResult> {
  return async ({
    hook,
    hookEvent,
    hookName,
    jsonInput,
    signal,
    hookId,
    hookIndex,
    pluginRoot,
    pluginId,
    skillRoot,
    forceSyncExecution,
    requestPrompt,
  }) => {
    // Capture before setup so completed diagnostics retain the historical duration.
    const diagnosticStartTimeMs = dependencies.now()
    const prepared = await dependencies.prepareCommand({
      command: hook.command,
      shell: hook.shell,
      timeoutSeconds: hook.timeout,
      hookEvent,
      hookIndex,
      pluginRoot,
      pluginId,
      skillRoot,
    })
    const child = await dependencies.launchProcess({
      shellType: prepared.shellType,
      originalCommand: hook.command,
      command: prepared.command,
      env: prepared.env,
      cwd: prepared.cwd,
      isWindows: prepared.isWindows,
    })
    const shellCommand = dependencies.composeShellCommand(
      child,
      signal,
      prepared.timeoutMs,
    )
    const processIO = dependencies.composeProcessIO(child)

    const configuredAsync = Boolean(hook.async || hook.asyncRewake)
    if (configuredAsync && !forceSyncExecution) {
      dependencies.log(
        `Hooks: Config-based async hook, backgrounding process async_hook_${child.pid}`,
      )
    }

    const configuredBackground = processIO.backgroundConfigured({
      configuredAsync,
      forceSyncExecution,
      jsonInput,
      asyncResponse: {
        async: true,
        asyncTimeout: prepared.timeoutMs,
      },
      background: asyncResponse =>
        dependencies.transferToBackground({
          processId: `async_hook_${child.pid}`,
          hookId,
          process: shellCommand,
          asyncResponse,
          hookEvent,
          hookName,
          command: hook.command,
          asyncRewake: hook.asyncRewake,
          pluginId,
        }),
    })
    if (configuredBackground.backgrounded) {
      return {
        stdout: '',
        stderr: '',
        output: '',
        status: 0,
        backgrounded: true,
      }
    }

    const streamingSession = processIO.startStreaming({
      inputWritten: configuredBackground.inputWritten,
      jsonInput,
      forceSyncExecution,
      requestPrompt,
      isAborted: () => signal.aborted,
      background: asyncResponse => {
        const processId = `async_hook_${child.pid}`
        dependencies.log(
          `Hooks: Detected async hook, backgrounding process ${processId}`,
        )
        return dependencies.transferToBackground({
          processId,
          hookId,
          process: shellCommand,
          asyncResponse,
          hookEvent,
          hookName,
          command: hook.command,
          pluginId,
        })
      },
    })

    return dependencies.runLifecycle({
      session: streamingSession,
      cleanup: () => shellCommand.cleanup(),
      hookId,
      hookName,
      hookEvent,
      hookIndex,
      diagnosticStartTimeMs,
    })
  }
}
