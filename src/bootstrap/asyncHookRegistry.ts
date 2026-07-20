import {
  createAsyncHookRegistry,
  type AsyncHookResponse as ApplicationAsyncHookResponse,
  type PendingAsyncHook as ApplicationPendingAsyncHook,
} from '../application/hooks/asyncHookRegistry.js'
import type {
  AsyncHookJSONOutput,
  HookEvent,
  SyncHookJSONOutput,
} from '../entrypoints/agentSdkTypes.js'
import { readHookShellCommandOutput } from '../infrastructure/hooks/hookShellCommand.js'
import { logForDebugging } from '../utils/debug.js'
import type { ShellCommand } from '../utils/ShellCommand.js'
import {
  emitHookResponse,
  startHookProgressInterval,
} from '../utils/hooks/hookEvents.js'
import { invalidateSessionEnvCache } from '../utils/sessionEnvironment.js'
import { jsonParse, jsonStringify } from '../utils/slowOperations.js'

type AsyncHookEvent = HookEvent | 'StatusLine' | 'FileSuggestion'

export type PendingAsyncHook = ApplicationPendingAsyncHook<
  ShellCommand,
  AsyncHookEvent
>

export type AsyncHookResponse = ApplicationAsyncHookResponse<
  SyncHookJSONOutput,
  AsyncHookEvent
>

const asyncHookRegistry = createAsyncHookRegistry<
  ShellCommand,
  AsyncHookJSONOutput,
  SyncHookJSONOutput,
  AsyncHookEvent
>({
  readOutput: readHookShellCommandOutput,
  startProgress: startHookProgressInterval,
  emitResponse: emitHookResponse,
  invalidateSessionEnvironment: invalidateSessionEnvCache,
  parseJson: jsonParse,
  stringifyJson: jsonStringify,
  log: logForDebugging,
  now: Date.now,
})

export const {
  registerPendingAsyncHook,
  getPendingAsyncHooks,
  checkForAsyncHookResponses,
  removeDeliveredAsyncHooks,
  finalizePendingAsyncHooks,
  clearAllAsyncHooks,
} = asyncHookRegistry
