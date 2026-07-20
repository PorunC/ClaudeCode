import { createEnvironmentHookUseCases } from '../application/hooks/runEnvironmentHooks.js'
import { DEFAULT_HOOK_EXECUTION_TIMEOUT_MS } from '../application/hooks/prepareHookCommandExecution.js'
import { invalidateSessionEnvCache } from '../utils/sessionEnvironment.js'
import { createBaseHookInput } from './baseHookInput.js'
import { executeHooksOutsideRepl } from './hooksOutsideRepl.js'

export const { executeCwdChangedHooks, executeFileChangedHooks } =
  createEnvironmentHookUseCases({
    createBaseHookInput: () => createBaseHookInput(undefined),
    executeHooks: executeHooksOutsideRepl,
    invalidateSessionEnvCache,
    defaultTimeoutMs: DEFAULT_HOOK_EXECUTION_TIMEOUT_MS,
  })
