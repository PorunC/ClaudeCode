import { describe, expect, test } from 'bun:test'
import type { SpawnTeammateConfig } from '../application/ports/teammateSpawn.js'
import type { RequestIt2Setup } from '../application/ports/teammateSetup.js'
import type { ToolUseContext } from '../Tool.js'
import {
  createTeammateSpawner,
  spawnTeammate,
} from './teammateSpawning.js'

describe('teammate spawning composition', () => {
  test('forwards the composed setup requester to the core use case', async () => {
    const config: SpawnTeammateConfig = {
      name: 'researcher',
      prompt: 'Inspect the dependency graph',
    }
    const requestIt2Setup: RequestIt2Setup = async () => 'use-tmux'
    const context = { requestIt2Setup } as ToolUseContext
    const expected = {
      data: {
        teammate_id: 'researcher@team',
        agent_id: 'researcher@team',
        name: 'researcher',
        tmux_session_name: 'session',
        tmux_window_name: 'window',
        tmux_pane_id: 'pane',
      },
    }
    const coreCalls: unknown[][] = []
    const composed = createTeammateSpawner(
      async (...args) => {
        coreCalls.push(args)
        return expected
      },
    )

    expect(await composed(config, context)).toBe(expected)
    expect(coreCalls).toEqual([[config, context, requestIt2Setup]])
  })

  test('keeps the legacy entry point connected to Bootstrap composition', async () => {
    const legacy = await import('../tools/shared/spawnMultiAgent.js')

    expect(legacy.spawnTeammate).toBe(spawnTeammate)
  })
})
