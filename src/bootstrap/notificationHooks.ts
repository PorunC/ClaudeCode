import { createNotificationHookUseCase } from '../application/hooks/runNotificationHooks.js'
import { DEFAULT_HOOK_EXECUTION_TIMEOUT_MS } from '../application/hooks/prepareHookCommandExecution.js'
import { createBaseHookInput } from './baseHookInput.js'
import { executeHooksOutsideRepl } from './hooksOutsideRepl.js'

export const executeNotificationHooks = createNotificationHookUseCase({
  createBaseHookInput: () => createBaseHookInput(undefined),
  executeHooks: input => executeHooksOutsideRepl(input),
  defaultTimeoutMs: DEFAULT_HOOK_EXECUTION_TIMEOUT_MS,
})
