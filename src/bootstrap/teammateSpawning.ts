import type {
  SpawnOutput,
  SpawnTeammate,
  SpawnTeammateConfig,
} from '../application/ports/teammateSpawn.js'
import type { RequestIt2Setup } from '../application/ports/teammateSetup.js'
import type { ToolUseContext } from '../Tool.js'
import { spawnTeammate as spawnTeammateCore } from '../tools/shared/spawnMultiAgentCore.js'

export type SpawnTeammateCore = (
  config: SpawnTeammateConfig,
  context: ToolUseContext,
  requestIt2Setup?: RequestIt2Setup,
) => Promise<{ data: SpawnOutput }>

export function createTeammateSpawner(
  spawnCore: SpawnTeammateCore,
): SpawnTeammate<ToolUseContext> {
  return (config, context) =>
    spawnCore(config, context, context.requestIt2Setup)
}

export const spawnTeammate = createTeammateSpawner(spawnTeammateCore)
