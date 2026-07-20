import { createWorktreeHookUseCases } from '../application/hooks/runWorktreeHooks.js'
import { DEFAULT_HOOK_EXECUTION_TIMEOUT_MS } from '../application/hooks/prepareHookCommandExecution.js'
import { logForDebugging } from '../utils/debug.js'
import {
  getHooksConfigFromSnapshot,
  shouldAllowManagedHooksOnly,
} from '../utils/hooks/hooksConfigSnapshot.js'
import { createBaseHookInput } from './baseHookInput.js'
import { executeHooksOutsideRepl } from './hooksOutsideRepl.js'
import { getRegisteredHooks } from './state.js'

export const {
  hasWorktreeCreateHook,
  executeWorktreeCreateHook,
  executeWorktreeRemoveHook,
  worktreeHookRuntime,
} = createWorktreeHookUseCases({
  getSnapshotHooks: hookEvent =>
    getHooksConfigFromSnapshot()?.[hookEvent],
  getRegisteredHooks: hookEvent => getRegisteredHooks()?.[hookEvent],
  shouldAllowManagedHooksOnly,
  createBaseHookInput: () => createBaseHookInput(undefined),
  executeHooks: executeHooksOutsideRepl,
  log: logForDebugging,
  executionTimeoutMs: DEFAULT_HOOK_EXECUTION_TIMEOUT_MS,
})
