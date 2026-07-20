import type { BaseHookInput } from '../application/hooks/createBaseHookInput.js'
import { DEFAULT_HOOK_EXECUTION_TIMEOUT_MS } from '../application/hooks/prepareHookCommandExecution.js'
import {
  createPostCompactHookUseCase,
} from '../application/hooks/runPostCompactHooks.js'
import type { HookOutsideReplResult } from '../application/hooks/runHooksOutsideRepl.js'
import { createBaseHookInput } from './baseHookInput.js'
import { executeHooksOutsideRepl } from './hooksOutsideRepl.js'

export const executePostCompactHooks = createPostCompactHookUseCase<
  BaseHookInput,
  HookOutsideReplResult
>({
  createBaseHookInput: () => createBaseHookInput(undefined),
  executeHooks: executeHooksOutsideRepl,
  defaultTimeoutMs: DEFAULT_HOOK_EXECUTION_TIMEOUT_MS,
})
