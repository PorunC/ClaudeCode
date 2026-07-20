import { createInstructionsLoadedHookRuntime } from '../application/hooks/instructionsLoaded.js'
import { DEFAULT_HOOK_EXECUTION_TIMEOUT_MS } from '../application/hooks/prepareHookCommandExecution.js'
import { getHooksConfigFromSnapshot } from '../utils/hooks/hooksConfigSnapshot.js'
import { createBaseHookInput } from './baseHookInput.js'
import { executeHooksOutsideRepl } from './hooksOutsideRepl.js'
import { getRegisteredHooks } from './state.js'

const runtime = createInstructionsLoadedHookRuntime({
  getSnapshotHooks: () =>
    getHooksConfigFromSnapshot()?.InstructionsLoaded,
  getRegisteredHooks: () => getRegisteredHooks()?.InstructionsLoaded,
  createBaseHookInput: () => createBaseHookInput(undefined),
  executeHooks: executeHooksOutsideRepl,
  defaultTimeoutMs: DEFAULT_HOOK_EXECUTION_TIMEOUT_MS,
})

export const {
  hasInstructionsLoadedHook,
  executeInstructionsLoadedHooks,
} = runtime
