import {
  normalizeStatusLineOutput,
  parseFileSuggestionOutput,
} from '../../domain/hooks/helperCommandOutput.js'

export type HookHelperCommandResult = {
  aborted: boolean
  status: number
  stdout: string
}

export type HookHelperLogOptions = {
  level: 'warn' | 'error'
}

export type HookHelperCommandDependencies<
  Command extends { command: string },
> = Readonly<{
  areAllHooksDisabled(): boolean
  shouldSkipDueToTrust(): boolean
  getStatusLineCommand(): Command | undefined
  getFileSuggestionCommand(): Command | undefined
  createTimeoutSignal(timeoutMs: number): AbortSignal
  serializeInput(input: unknown): string
  createId(): string
  executeCommand(input: {
    command: Command
    hookEvent: 'StatusLine' | 'FileSuggestion'
    hookName: 'statusLine' | 'FileSuggestion'
    jsonInput: string
    signal: AbortSignal
    hookId: string
  }): Promise<HookHelperCommandResult>
  log(message: string, options?: HookHelperLogOptions): void
}>

export type RunStatusLineCommandInput<Input> = {
  input: Input
  signal?: AbortSignal
  timeoutMs: number
  logResult: boolean
}

export type RunFileSuggestionCommandInput<Input> = {
  input: Input
  signal?: AbortSignal
  timeoutMs: number
}

/** Create the two configured helper-command application use cases. */
export function createHookHelperCommands<Command extends { command: string }>(
  dependencies: HookHelperCommandDependencies<Command>,
) {
  return {
    async runStatusLineCommand<Input>({
      input,
      signal,
      timeoutMs,
      logResult,
    }: RunStatusLineCommandInput<Input>): Promise<string | undefined> {
      if (dependencies.areAllHooksDisabled()) return undefined
      if (dependencies.shouldSkipDueToTrust()) {
        dependencies.log(
          'Skipping StatusLine command execution - workspace trust not accepted',
        )
        return undefined
      }

      const command = dependencies.getStatusLineCommand()
      if (!command) return undefined
      const abortSignal =
        signal || dependencies.createTimeoutSignal(timeoutMs)

      try {
        const result = await dependencies.executeCommand({
          command,
          hookEvent: 'StatusLine',
          hookName: 'statusLine',
          jsonInput: dependencies.serializeInput(input),
          signal: abortSignal,
          hookId: dependencies.createId(),
        })
        if (result.aborted) return undefined

        if (result.status === 0) {
          const output = normalizeStatusLineOutput(result.stdout)
          if (output) {
            if (logResult) {
              dependencies.log(
                `StatusLine [${command.command}] completed with status ${result.status}`,
              )
            }
            return output
          }
        } else if (logResult) {
          dependencies.log(
            `StatusLine [${command.command}] completed with status ${result.status}`,
            { level: 'warn' },
          )
        }

        return undefined
      } catch (error) {
        dependencies.log(`Status hook failed: ${error}`, { level: 'error' })
        return undefined
      }
    },

    async runFileSuggestionCommand<Input>({
      input,
      signal,
      timeoutMs,
    }: RunFileSuggestionCommandInput<Input>): Promise<string[]> {
      if (dependencies.areAllHooksDisabled()) return []
      if (dependencies.shouldSkipDueToTrust()) {
        dependencies.log(
          'Skipping FileSuggestion command execution - workspace trust not accepted',
        )
        return []
      }

      const command = dependencies.getFileSuggestionCommand()
      if (!command) return []
      const abortSignal =
        signal || dependencies.createTimeoutSignal(timeoutMs)

      try {
        const result = await dependencies.executeCommand({
          command,
          hookEvent: 'FileSuggestion',
          hookName: 'FileSuggestion',
          jsonInput: dependencies.serializeInput(input),
          signal: abortSignal,
          hookId: dependencies.createId(),
        })
        if (result.aborted || result.status !== 0) return []
        return parseFileSuggestionOutput(result.stdout)
      } catch (error) {
        dependencies.log(`File suggestion helper failed: ${error}`, {
          level: 'error',
        })
        return []
      }
    },
  }
}
