import type { ElicitResult } from '@modelcontextprotocol/sdk/types.js'
import type { BaseHookInput } from '../application/hooks/createBaseHookInput.js'
import {
  createElicitationHookUseCases,
  type ElicitationHookResult as ApplicationElicitationHookResult,
  type ElicitationResultHookResult as ApplicationElicitationResultHookResult,
} from '../application/hooks/runElicitationHooks.js'
import type { HookOutsideReplResult } from '../application/hooks/runHooksOutsideRepl.js'
import { DEFAULT_HOOK_EXECUTION_TIMEOUT_MS } from '../application/hooks/prepareHookCommandExecution.js'
import { createBaseHookInput } from './baseHookInput.js'
import { parseElicitationHookOutput } from './elicitationHookOutput.js'
import { executeHooksOutsideRepl } from './hooksOutsideRepl.js'

/** Re-export ElicitResult as the established public response contract. */
export type ElicitationResponse = ElicitResult
export type ElicitationHookResult =
  ApplicationElicitationHookResult<ElicitationResponse>
export type ElicitationResultHookResult =
  ApplicationElicitationResultHookResult<ElicitationResponse>

export const { executeElicitationHooks, executeElicitationResultHooks } =
  createElicitationHookUseCases<
    BaseHookInput,
    HookOutsideReplResult,
    ElicitationResponse
  >({
    createBaseHookInput: permissionMode =>
      createBaseHookInput(permissionMode),
    executeHooks: input => executeHooksOutsideRepl(input),
    parseHookOutput: (result, expectedEventName) =>
      parseElicitationHookOutput(result, expectedEventName),
    defaultTimeoutMs: DEFAULT_HOOK_EXECUTION_TIMEOUT_MS,
  })
