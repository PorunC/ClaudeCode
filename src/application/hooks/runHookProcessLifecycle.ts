import type {
  HookProcessOutput,
  HookProcessResult,
  HookProcessStreamingSession,
} from './hookProcessIO.js'

export type HookProcessDiagnosticData = Record<
  string,
  string | number | boolean | undefined
>

export type HookProcessLifecycleDependencies = Readonly<{
  startProgress(input: {
    hookId: string
    hookName: string
    hookEvent: string
    getOutput(): Promise<HookProcessOutput>
  }): () => void
  emitDiagnostic(name: string, data: HookProcessDiagnosticData): void
  log(message: string): void
  getErrorCode(error: unknown): string | undefined
  getErrorMessage(error: unknown): string
  now(): number
}>

export type RunHookProcessLifecycleInput = {
  session: HookProcessStreamingSession
  cleanup(): void
  hookId: string
  hookName: string
  hookEvent: string
  hookIndex?: number
  diagnosticStartTimeMs: number
}

function shouldEmitHookDiagnostics(hookEvent: string): boolean {
  return (
    hookEvent === 'SessionStart' ||
    hookEvent === 'Setup' ||
    hookEvent === 'SessionEnd'
  )
}

/** Wait for one foreground hook process and release its owned resources. */
export function createHookProcessLifecycleRunner(
  dependencies: HookProcessLifecycleDependencies,
): (input: RunHookProcessLifecycleInput) => Promise<HookProcessResult> {
  return async ({
    session,
    cleanup,
    hookId,
    hookName,
    hookEvent,
    hookIndex,
    diagnosticStartTimeMs,
  }) => {
    const shouldEmitDiagnostics = shouldEmitHookDiagnostics(hookEvent)
    let diagnosticExitCode: number | undefined
    let diagnosticAborted = false

    const stopProgress = dependencies.startProgress({
      hookId,
      hookName,
      hookEvent,
      getOutput: async () => session.getOutput(),
    })
    const stdinWrite = session.writeInitialInput()

    try {
      if (shouldEmitDiagnostics) {
        dependencies.emitDiagnostic('hook_spawn_started', {
          hook_event_name: hookEvent,
          index: hookIndex,
        })
      }

      await Promise.race([stdinWrite, session.error])
      const result = await Promise.race([
        session.asyncResult,
        session.closeResult,
        session.error,
      ])
      await session.waitForPromptResponses()
      diagnosticExitCode = result.status
      diagnosticAborted = result.aborted ?? false
      return result
    } catch (error) {
      const code = dependencies.getErrorCode(error)
      diagnosticExitCode = 1

      if (code === 'EPIPE') {
        dependencies.log(
          'EPIPE error while writing to hook stdin (hook command likely closed early)',
        )
        const message =
          'Hook command closed stdin before hook input was fully written (EPIPE)'
        return {
          stdout: '',
          stderr: message,
          output: message,
          status: 1,
        }
      }

      if (code === 'ABORT_ERR') {
        diagnosticAborted = true
        return {
          stdout: '',
          stderr: 'Hook cancelled',
          output: 'Hook cancelled',
          status: 1,
          aborted: true,
        }
      }

      const message =
        'Error occurred while executing hook command: ' +
        dependencies.getErrorMessage(error)
      return {
        stdout: '',
        stderr: message,
        output: message,
        status: 1,
      }
    } finally {
      if (shouldEmitDiagnostics) {
        dependencies.emitDiagnostic('hook_spawn_completed', {
          hook_event_name: hookEvent,
          index: hookIndex,
          duration_ms: dependencies.now() - diagnosticStartTimeMs,
          exit_code: diagnosticExitCode,
          aborted: diagnosticAborted,
        })
      }
      stopProgress()
      if (!session.isOwnershipTransferred()) cleanup()
    }
  }
}
