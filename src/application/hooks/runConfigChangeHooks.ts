import {
  applyConfigChangeBlockingPolicy,
  type ConfigChangeBlockingResult,
  type ConfigChangeSource,
} from '../../domain/settings/configChange.js'

export type ConfigChangeHookInput = {
  hook_event_name: 'ConfigChange'
  source: ConfigChangeSource
  file_path?: string
}

export type ConfigChangeHookDependencies<
  BaseInput extends object,
  Result extends ConfigChangeBlockingResult,
> = Readonly<{
  createBaseHookInput(): BaseInput
  executeHooks(input: {
    hookInput: BaseInput & ConfigChangeHookInput
    timeoutMs: number
    matchQuery: ConfigChangeSource
  }): Promise<Result[]>
  defaultTimeoutMs: number
}>

/** Create the ConfigChange Hook execution use case from explicit ports. */
export function createConfigChangeHookUseCase<
  BaseInput extends object,
  Result extends ConfigChangeBlockingResult,
>(dependencies: ConfigChangeHookDependencies<BaseInput, Result>) {
  return async function executeConfigChangeHooks(
    source: ConfigChangeSource,
    filePath?: string,
    timeoutMs: number = dependencies.defaultTimeoutMs,
  ): Promise<Result[]> {
    const hookInput = {
      ...dependencies.createBaseHookInput(),
      hook_event_name: 'ConfigChange' as const,
      source,
      file_path: filePath,
    }
    const results = await dependencies.executeHooks({
      hookInput,
      timeoutMs,
      matchQuery: source,
    })
    return applyConfigChangeBlockingPolicy(source, results)
  }
}
