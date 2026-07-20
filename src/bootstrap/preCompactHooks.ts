import type { BaseHookInput } from '../application/hooks/createBaseHookInput.js'
import { DEFAULT_HOOK_EXECUTION_TIMEOUT_MS } from '../application/hooks/prepareHookCommandExecution.js'
import {
  createPreCompactHookUseCase,
} from '../application/hooks/runPreCompactHooks.js'
import type { HookOutsideReplResult } from '../application/hooks/runHooksOutsideRepl.js'
import { createBaseHookInput } from './baseHookInput.js'
import { executeHooksOutsideRepl } from './hooksOutsideRepl.js'

export const executePreCompactHooks = createPreCompactHookUseCase<
  BaseHookInput,
  HookOutsideReplResult
>({
  createBaseHookInput: () => createBaseHookInput(undefined),
  executeHooks: executeHooksOutsideRepl,
  defaultTimeoutMs: DEFAULT_HOOK_EXECUTION_TIMEOUT_MS,
})
