import type { BaseHookInput } from '../application/hooks/createBaseHookInput.js'
import { DEFAULT_HOOK_EXECUTION_TIMEOUT_MS } from '../application/hooks/prepareHookCommandExecution.js'
import { createSessionEndHookUseCase } from '../application/hooks/runSessionEndHooks.js'
import type { HookOutsideReplResult } from '../application/hooks/runHooksOutsideRepl.js'
import { writeStderr } from '../infrastructure/terminal/stderr.js'
import type { AppState } from '../state/AppStateStore.js'
import { clearSessionHooks } from '../utils/hooks/sessionHooks.js'
import { createBaseHookInput } from './baseHookInput.js'
import { executeHooksOutsideRepl } from './hooksOutsideRepl.js'
import { getSessionEndHookTimeoutMs } from './sessionEndHookTimeout.js'
import { getSessionId } from './state.js'

export { getSessionEndHookTimeoutMs }

export const executeSessionEndHooks = createSessionEndHookUseCase<
  BaseHookInput,
  HookOutsideReplResult,
  AppState
>({
  createBaseHookInput: () => createBaseHookInput(undefined),
  executeHooks: executeHooksOutsideRepl,
  reportFailure: writeStderr,
  getSessionId,
  clearSessionHooks,
  defaultTimeoutMs: DEFAULT_HOOK_EXECUTION_TIMEOUT_MS,
})
