import { describe, expect, test } from 'bun:test'
import { runReloadPluginsControlFlow } from './runReloadPluginsControlFlow.js'

type Command = { name: string }
type Agent = { agentType: string; source: string }
type Plugin = { name: string }

const refreshedAgents: Agent[] = [
  { agentType: 'plugin-agent', source: 'plugin' },
]
const initialAgents: Agent[] = [
  { agentType: 'flag-agent', source: 'flagSettings' },
  { agentType: 'stale-agent', source: 'plugin' },
]

function createHarness() {
  const events: string[] = []
  let currentCommands: Command[] = [{ name: 'old-command' }]
  let currentAgents: Agent[] = initialAgents
  let reloadCount = 0
  const failures: unknown[] = []

  return {
    events,
    failures,
    get currentCommands() {
      return currentCommands
    },
    get currentAgents() {
      return currentAgents
    },
    dependencies: {
      reloadPlugins: async () => {
        events.push('reload')
        reloadCount += 1
        return {
          agentDefinitions: { allAgents: refreshedAgents },
          error_count: reloadCount,
        }
      },
      getCurrentAgents: () => currentAgents,
      setCurrentAgents: (agents: Agent[]) => {
        events.push('set-agents')
        currentAgents = agents
      },
      isSdkAgent: (agent: Agent) => agent.source === 'flagSettings',
      loadCommands: async () => {
        events.push('commands:start')
        return [{ name: 'new-command' }]
      },
      getCurrentCommands: () => currentCommands,
      setCurrentCommands: (commands: Command[]) => {
        events.push('set-commands')
        currentCommands = commands
      },
      applyPluginMcpDiff: async () => {
        events.push('mcp:start')
      },
      loadPlugins: async () => {
        events.push('plugins:start')
        return { enabled: [{ name: 'plugin' }] }
      },
      logFailure: (error: unknown) => failures.push(error),
    },
  }
}

describe('reload plugins SDK control flow', () => {
  test('refreshes state, preserves SDK agents, and returns all follow-up data', async () => {
    const harness = createHarness()

    const result = await runReloadPluginsControlFlow(harness.dependencies)

    expect(harness.events).toEqual([
      'reload',
      'set-agents',
      'commands:start',
      'mcp:start',
      'plugins:start',
      'set-commands',
    ])
    expect(harness.currentAgents).toEqual([
      refreshedAgents[0],
      initialAgents[0],
    ])
    expect(result).toEqual({
      commands: [{ name: 'new-command' }],
      agents: [refreshedAgents[0], initialAgents[0]],
      plugins: [{ name: 'plugin' }],
      error_count: 1,
    })
  })

  test('starts all best-effort follow-ups concurrently', async () => {
    const started: string[] = []
    let resolveAllStarted!: () => void
    const allStarted = new Promise<void>(resolve => {
      resolveAllStarted = resolve
    })
    let releaseCommands!: () => void
    let releaseMcp!: () => void
    let releasePlugins!: () => void
    const markStarted = (name: string) => {
      started.push(name)
      if (started.length === 3) resolveAllStarted()
    }

    const harness = createHarness()
    const run = runReloadPluginsControlFlow({
      ...harness.dependencies,
      loadCommands: () =>
        new Promise<Command[]>(resolve => {
          releaseCommands = () => resolve([{ name: 'new-command' }])
          markStarted('commands')
        }),
      applyPluginMcpDiff: () =>
        new Promise<void>(resolve => {
          releaseMcp = resolve
          markStarted('mcp')
        }),
      loadPlugins: () =>
        new Promise<{ enabled: Plugin[] }>(resolve => {
          releasePlugins = () => resolve({ enabled: [{ name: 'plugin' }] })
          markStarted('plugins')
        }),
    })

    await allStarted
    expect(started).toEqual(['commands', 'mcp', 'plugins'])
    releaseCommands()
    releaseMcp()
    releasePlugins()
    await run
  })

  test('logs follow-up failures in command, MCP, plugin order and keeps fallbacks', async () => {
    const harness = createHarness()
    const commandError = new Error('commands failed')
    const mcpError = new Error('MCP failed')
    const pluginError = new Error('plugins failed')
    const result = await runReloadPluginsControlFlow({
      ...harness.dependencies,
      loadCommands: async () => {
        throw commandError
      },
      applyPluginMcpDiff: async () => {
        throw mcpError
      },
      loadPlugins: async () => {
        throw pluginError
      },
    })

    expect(harness.failures).toEqual([commandError, mcpError, pluginError])
    expect(result.commands).toEqual([{ name: 'old-command' }])
    expect(result.plugins).toEqual([])
    expect(result.agents).toEqual([refreshedAgents[0], initialAgents[0]])
  })

  test('propagates core reload failures without starting follow-ups', async () => {
    const harness = createHarness()
    const error = new Error('reload failed')
    let followUpStarted = false

    await expect(
      runReloadPluginsControlFlow({
        ...harness.dependencies,
        reloadPlugins: async () => {
          throw error
        },
        loadCommands: async () => {
          followUpStarted = true
          return []
        },
        applyPluginMcpDiff: async () => {
          followUpStarted = true
        },
        loadPlugins: async () => {
          followUpStarted = true
          return { enabled: [] }
        },
      }),
    ).rejects.toBe(error)
    expect(followUpStarted).toBe(false)
    expect(harness.events).toEqual([])
  })

  test('keeps the coordinator independent of CLI, SDK, and runtime details', async () => {
    const source = await Bun.file(
      new URL('./runReloadPluginsControlFlow.ts', import.meta.url),
    ).text()

    expect(source).not.toContain('cli/')
    expect(source).not.toContain('entrypoints/')
    expect(source).not.toContain('@anthropic-ai')
    expect(source).not.toContain('bun:')
    expect(source).not.toContain('process.')
  })
})
