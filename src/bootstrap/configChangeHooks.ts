import { createConfigChangeHookUseCase } from '../application/hooks/runConfigChangeHooks.js'
import { DEFAULT_HOOK_EXECUTION_TIMEOUT_MS } from '../application/hooks/prepareHookCommandExecution.js'
import { createBaseHookInput } from './baseHookInput.js'
import { executeHooksOutsideRepl } from './hooksOutsideRepl.js'

export const executeConfigChangeHooks = createConfigChangeHookUseCase({
  createBaseHookInput: () => createBaseHookInput(undefined),
  executeHooks: executeHooksOutsideRepl,
  defaultTimeoutMs: DEFAULT_HOOK_EXECUTION_TIMEOUT_MS,
})
