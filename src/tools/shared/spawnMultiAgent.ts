import type { ToolUseContext } from '../../Tool.js'
import { createIt2SetupRequester } from '../../presentation/teammate/requestIt2Setup.js'
import {
  spawnTeammate as spawnTeammateCore,
  type SpawnOutput,
  type SpawnTeammateConfig,
} from './spawnMultiAgentCore.js'

export {
  generateUniqueTeammateName,
  resolveTeammateModel,
} from './spawnMultiAgentCore.js'
export type { SpawnOutput, SpawnTeammateConfig } from './spawnMultiAgentCore.js'

/** Compatibility entry point for callers that still expect UI wiring here. */
export async function spawnTeammate(
  config: SpawnTeammateConfig,
  context: ToolUseContext,
): Promise<{ data: SpawnOutput }> {
  const requestIt2Setup = context.setToolJSX
    ? createIt2SetupRequester(context.setToolJSX)
    : undefined
  return spawnTeammateCore(config, context, requestIt2Setup)
}
