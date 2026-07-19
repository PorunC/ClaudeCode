import { describe, expect, test } from 'bun:test'
import {
  addMcpConfig,
  removeMcpConfig,
  type ManageServerConfigDependencies,
  type McpConfigCollection,
} from './manageServerConfig.js'
import type {
  McpServerConfig,
  ScopedMcpServerConfig,
} from '../../services/mcp/types.js'

const serverConfig: McpServerConfig = {
  type: 'stdio',
  command: 'node',
  args: ['server.js'],
}

function createHarness(overrides: Partial<ManageServerConfigDependencies> = {}) {
  const trace: string[] = []
  let projectServers: Record<string, ScopedMcpServerConfig> = {}
  let globalConfig: McpConfigCollection = {}
  let localConfig: McpConfigCollection = {}
  const dependencies: ManageServerConfigDependencies = {
    isReservedName: name => {
      trace.push(`reserved:${name}`)
      return false
    },
    doesEnterpriseConfigExist: () => {
      trace.push('enterprise')
      return false
    },
    validateConfig: config => {
      trace.push('validate')
      return { success: true, data: config as McpServerConfig }
    },
    isServerDenied: name => {
      trace.push(`deny:${name}`)
      return false
    },
    isServerAllowed: name => {
      trace.push(`allow:${name}`)
      return true
    },
    readProjectConfig: () => {
      trace.push('read:project')
      return { servers: projectServers }
    },
    readGlobalConfig: () => {
      trace.push('read:user')
      return globalConfig
    },
    readLocalConfig: () => {
      trace.push('read:local')
      return localConfig
    },
    writeProjectConfig: config => {
      trace.push('write:project')
      projectServers = Object.fromEntries(
        Object.entries(config.mcpServers).map(([name, value]) => [
          name,
          { ...value, scope: 'project' as const },
        ]),
      )
      return Promise.resolve()
    },
    saveGlobalConfig: updater => {
      trace.push('write:user')
      globalConfig = updater(globalConfig)
    },
    saveLocalConfig: updater => {
      trace.push('write:local')
      localConfig = updater(localConfig)
    },
    ...overrides,
  }
  return {
    dependencies,
    trace,
    getProject: () => projectServers,
    getGlobal: () => globalConfig,
    getLocal: () => localConfig,
    setProject: (servers: Record<string, ScopedMcpServerConfig>) => {
      projectServers = servers
    },
    setGlobal: (config: McpConfigCollection) => {
      globalConfig = config
    },
    setLocal: (config: McpConfigCollection) => {
      localConfig = config
    },
  }
}

describe('MCP server configuration application flow', () => {
  test('validates and adds a user server in the established order', async () => {
    const harness = createHarness()

    const operation = addMcpConfig(
      'demo',
      serverConfig,
      'user',
      harness.dependencies,
    )

    expect(harness.getGlobal()).toEqual({ mcpServers: { demo: serverConfig } })
    expect(harness.trace).toEqual([
      'reserved:demo',
      'enterprise',
      'validate',
      'deny:demo',
      'allow:demo',
      'read:user',
      'write:user',
    ])
    await operation
  })

  test('strips project scopes and preserves the project second read before writing', async () => {
    const harness = createHarness()
    harness.setProject({ existing: { ...serverConfig, scope: 'project' } })

    await addMcpConfig('demo', serverConfig, 'project', harness.dependencies)

    expect(harness.getProject()).toEqual({
      existing: { ...serverConfig, scope: 'project' },
      demo: { ...serverConfig, scope: 'project' },
    })
    expect(harness.trace).toEqual([
      'reserved:demo',
      'enterprise',
      'validate',
      'deny:demo',
      'allow:demo',
      'read:project',
      'read:project',
      'write:project',
    ])
  })

  test('stops before persistence for reserved names, enterprise mode, invalid config, or policy', async () => {
    await expect(
      addMcpConfig(
        'bad name',
        serverConfig,
        'user',
        createHarness().dependencies,
      ),
    ).rejects.toThrow(
      'Invalid name bad name. Names can only contain letters, numbers, hyphens, and underscores.',
    )

    const reserved = createHarness({ isReservedName: async () => true })
    await expect(
      addMcpConfig('reserved', serverConfig, 'user', reserved.dependencies),
    ).rejects.toThrow('Cannot add MCP server "reserved": this name is reserved.')

    const enterprise = createHarness({ doesEnterpriseConfigExist: () => true })
    await expect(
      addMcpConfig('demo', serverConfig, 'user', enterprise.dependencies),
    ).rejects.toThrow('enterprise MCP configuration is active')

    const invalid = createHarness({
      validateConfig: () => ({
        success: false,
        issues: [{ path: ['command'], message: 'Command cannot be empty' }],
      }),
    })
    await expect(
      addMcpConfig('demo', {}, 'user', invalid.dependencies),
    ).rejects.toThrow('Invalid configuration: command: Command cannot be empty')

    const denied = createHarness({ isServerDenied: () => true })
    await expect(
      addMcpConfig('demo', serverConfig, 'user', denied.dependencies),
    ).rejects.toThrow('explicitly blocked by enterprise policy')

    const disallowed = createHarness({ isServerAllowed: () => false })
    await expect(
      addMcpConfig('demo', serverConfig, 'user', disallowed.dependencies),
    ).rejects.toThrow('not allowed by enterprise policy')
  })

  test('rejects duplicates and unsupported scopes with the established messages', async () => {
    const project = createHarness()
    project.setProject({ demo: { ...serverConfig, scope: 'project' } })
    await expect(
      addMcpConfig('demo', serverConfig, 'project', project.dependencies),
    ).rejects.toThrow('MCP server demo already exists in .mcp.json')

    const user = createHarness()
    user.setGlobal({ mcpServers: { demo: serverConfig } })
    await expect(
      addMcpConfig('demo', serverConfig, 'user', user.dependencies),
    ).rejects.toThrow('MCP server demo already exists in user config')

    const local = createHarness()
    local.setLocal({ mcpServers: { demo: serverConfig } })
    await expect(
      addMcpConfig('demo', serverConfig, 'local', local.dependencies),
    ).rejects.toThrow('MCP server demo already exists in local config')

    await expect(
      addMcpConfig(
        'demo',
        serverConfig,
        'dynamic',
        createHarness().dependencies,
      ),
    ).rejects.toThrow('Cannot add MCP server to scope: dynamic')
    await expect(
      removeMcpConfig('demo', 'enterprise', createHarness().dependencies),
    ).rejects.toThrow('Cannot remove MCP server from scope: enterprise')
  })

  test('removes project, user, and local servers with scope-specific errors', async () => {
    const harness = createHarness()
    harness.setProject({ demo: { ...serverConfig, scope: 'project' } })
    harness.setGlobal({ mcpServers: { demo: serverConfig } })
    harness.setLocal({ mcpServers: { demo: serverConfig } })

    await removeMcpConfig('demo', 'project', harness.dependencies)
    await removeMcpConfig('demo', 'user', harness.dependencies)
    await removeMcpConfig('demo', 'local', harness.dependencies)

    expect(harness.getProject()).toEqual({})
    expect(harness.getGlobal()).toEqual({ mcpServers: {} })
    expect(harness.getLocal()).toEqual({ mcpServers: {} })
    expect(harness.trace).toEqual([
      'read:project',
      'write:project',
      'read:user',
      'write:user',
      'read:local',
      'write:local',
    ])

    await expect(
      removeMcpConfig('missing', 'project', harness.dependencies),
    ).rejects.toThrow('No MCP server found with name: missing in .mcp.json')
    await expect(
      removeMcpConfig('missing', 'user', harness.dependencies),
    ).rejects.toThrow('No user-scoped MCP server found with name: missing')
    await expect(
      removeMcpConfig('missing', 'local', harness.dependencies),
    ).rejects.toThrow('No project-local MCP server found with name: missing')
  })

  test('wraps project writer failures without changing their text', async () => {
    const addHarness = createHarness({
      writeProjectConfig: () => Promise.reject(new Error('disk full')),
    })
    await expect(
      addMcpConfig('demo', serverConfig, 'project', addHarness.dependencies),
    ).rejects.toThrow('Failed to write to .mcp.json: Error: disk full')

    const removeHarness = createHarness({
      readProjectConfig: () => ({
        servers: { demo: { ...serverConfig, scope: 'project' } },
      }),
      writeProjectConfig: () => Promise.reject(new Error('read only')),
    })
    await expect(
      removeMcpConfig('demo', 'project', removeHarness.dependencies),
    ).rejects.toThrow('Failed to remove from .mcp.json: Error: read only')
  })
})
