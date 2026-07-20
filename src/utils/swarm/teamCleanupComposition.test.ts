import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'fs'
import { TEAM_LEAD_NAME } from './constants.js'
import {
  cleanupTeammatePanes,
  type TeamFile,
} from './teamHelpers.js'

type TeamMember = TeamFile['members'][number]

function member(overrides: Partial<TeamMember>): TeamMember {
  return {
    agentId: 'agent@test-team',
    name: 'agent',
    joinedAt: 1,
    tmuxPaneId: '%1',
    cwd: '/workspace',
    subscriptions: [],
    ...overrides,
  }
}

describe('session team pane cleanup composition', () => {
  test('kills only pane-backed teammates through the injected runtime', async () => {
    let runtimeLoads = 0
    let registrationCalls = 0
    let detectionCalls = 0
    const backendTypes: string[] = []
    const killed: Array<{ paneId: string; useExternalSession?: boolean }> = []

    await cleanupTeammatePanes(
      [
        member({ name: TEAM_LEAD_NAME, backendType: 'tmux' }),
        member({ name: 'tmux-agent', tmuxPaneId: '%2', backendType: 'tmux' }),
        member({
          name: 'iterm-agent',
          tmuxPaneId: 'session-3',
          backendType: 'iterm2',
        }),
        member({ name: 'local-agent', backendType: 'in-process' }),
        member({ name: 'legacy-agent', backendType: undefined }),
      ],
      async () => {
        runtimeLoads += 1
        return {
          async ensureBackendsRegistered() {
            registrationCalls += 1
          },
          getBackendByType(type) {
            backendTypes.push(type)
            return {
              async killPane(paneId, useExternalSession) {
                killed.push({ paneId, useExternalSession })
                return true
              },
            }
          },
          async isInsideTmux() {
            detectionCalls += 1
            return false
          },
        }
      },
    )

    expect(runtimeLoads).toBe(1)
    expect(registrationCalls).toBe(1)
    expect(detectionCalls).toBe(1)
    expect(backendTypes).toEqual(['tmux', 'iterm2'])
    expect(killed).toEqual([
      { paneId: '%2', useExternalSession: true },
      { paneId: 'session-3', useExternalSession: true },
    ])
  })

  test('does not load the backend runtime without pane-backed teammates', async () => {
    let runtimeLoads = 0

    await cleanupTeammatePanes(
      [member({ backendType: 'in-process' })],
      async () => {
        runtimeLoads += 1
        throw new Error('runtime should remain lazy')
      },
    )

    expect(runtimeLoads).toBe(0)
  })

  test('keeps backend loading at the shutdown composition boundary', () => {
    const helperSource = readFileSync(
      new URL('./teamHelpers.ts', import.meta.url),
      'utf8',
    )
    const helperImports = new Bun.Transpiler({ loader: 'ts' }).scanImports(
      helperSource,
    )

    expect(
      helperImports.some(imported =>
        [
          './backends/registry.js',
          './backends/detection.js',
        ].includes(imported.path),
      ),
    ).toBe(false)

    const initSource = readFileSync(
      new URL('../../entrypoints/init.ts', import.meta.url),
      'utf8',
    )
    const initImports = new Bun.Transpiler({ loader: 'ts' }).scanImports(
      initSource,
    )
    for (const path of [
      '../utils/swarm/teamHelpers.js',
      '../utils/swarm/backends/registry.js',
      '../utils/swarm/backends/detection.js',
    ]) {
      expect(
        initImports.some(
          imported =>
            imported.kind === 'dynamic-import' && imported.path === path,
        ),
      ).toBe(true)
    }
  })
})
