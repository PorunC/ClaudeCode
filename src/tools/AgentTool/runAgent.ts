import { collaborationLifecycleHookRuntime } from '../../bootstrap/collaborationHookRuntime.js'
import {
  runAgentWithHooks,
  type RunAgentParams,
} from './runAgentCore.js'

/** Compatibility facade for the Bootstrap-composed agent runner. */
export async function* runAgent(params: RunAgentParams) {
  return yield* runAgentWithHooks(params, collaborationLifecycleHookRuntime)
}

export {
  filterIncompleteToolCalls,
  type RunAgentParams,
} from './runAgentCore.js'
