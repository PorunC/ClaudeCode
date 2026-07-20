import type { ChildProcessWithoutNullStreams } from 'child_process'
import { createHookProcessIOCoordinator } from '../application/hooks/hookProcessIO.js'
import { adaptHookProcessIO } from '../infrastructure/hooks/hookProcessIO.js'
import type {
  AsyncHookJSONOutput,
  HookJSONOutput,
} from '../entrypoints/agentSdkTypes.js'
import {
  isAsyncHookJSONOutput,
  promptRequestSchema,
  type PromptRequest,
  type PromptResponse,
} from '../types/hooks.js'
import { logForDebugging } from '../utils/debug.js'
import { jsonParse, jsonStringify } from '../utils/slowOperations.js'

export function composeHookProcessIO(child: ChildProcessWithoutNullStreams) {
  return createHookProcessIOCoordinator<
    PromptRequest,
    PromptResponse,
    AsyncHookJSONOutput
  >(adaptHookProcessIO(child), {
    parseJson: jsonParse,
    stringifyJson: jsonStringify,
    parsePromptRequest(value) {
      const result = promptRequestSchema().safeParse(value)
      return result.success ? result.data : undefined
    },
    isAsyncResponse(value): value is AsyncHookJSONOutput {
      return isAsyncHookJSONOutput(value as HookJSONOutput)
    },
    log: logForDebugging,
  })
}
