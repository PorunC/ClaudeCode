import {
  projectEnvironmentHookResults,
  type EnvironmentHookResultFields,
} from '../../domain/hooks/environmentHookResults.js'

export type EnvironmentHookInput =
  | {
      hook_event_name: 'CwdChanged'
      old_cwd: string
      new_cwd: string
    }
  | {
      hook_event_name: 'FileChanged'
      file_path: string
      event: 'change' | 'add' | 'unlink'
    }

export type EnvironmentHookRunResult<Result> = {
  results: Result[]
  watchPaths: string[]
  systemMessages: string[]
}

export type EnvironmentHookDependencies<
  BaseInput extends object,
  Result extends EnvironmentHookResultFields,
> = Readonly<{
  createBaseHookInput(): BaseInput
  executeHooks(input: {
    hookInput: BaseInput & EnvironmentHookInput
    timeoutMs: number
  }): Promise<Result[]>
  invalidateSessionEnvCache(): void
  defaultTimeoutMs: number
}>

/** Create CwdChanged and FileChanged Hook use cases from explicit ports. */
export function createEnvironmentHookUseCases<
  BaseInput extends object,
  Result extends EnvironmentHookResultFields,
>(dependencies: EnvironmentHookDependencies<BaseInput, Result>) {
  async function executeEnvironmentHooks(
    hookInput: BaseInput & EnvironmentHookInput,
    timeoutMs: number,
  ): Promise<EnvironmentHookRunResult<Result>> {
    const results = await dependencies.executeHooks({ hookInput, timeoutMs })
    if (results.length > 0) dependencies.invalidateSessionEnvCache()
    return { results, ...projectEnvironmentHookResults(results) }
  }

  function executeCwdChangedHooks(
    oldCwd: string,
    newCwd: string,
    timeoutMs: number = dependencies.defaultTimeoutMs,
  ): Promise<EnvironmentHookRunResult<Result>> {
    const hookInput = {
      ...dependencies.createBaseHookInput(),
      hook_event_name: 'CwdChanged' as const,
      old_cwd: oldCwd,
      new_cwd: newCwd,
    }
    return executeEnvironmentHooks(hookInput, timeoutMs)
  }

  function executeFileChangedHooks(
    filePath: string,
    event: 'change' | 'add' | 'unlink',
    timeoutMs: number = dependencies.defaultTimeoutMs,
  ): Promise<EnvironmentHookRunResult<Result>> {
    const hookInput = {
      ...dependencies.createBaseHookInput(),
      hook_event_name: 'FileChanged' as const,
      file_path: filePath,
      event,
    }
    return executeEnvironmentHooks(hookInput, timeoutMs)
  }

  return { executeCwdChangedHooks, executeFileChangedHooks }
}
