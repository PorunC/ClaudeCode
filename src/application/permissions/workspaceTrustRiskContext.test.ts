import { describe, expect, test } from 'bun:test'
import type { WorkspaceTrustCommandDescriptor } from '../../domain/permissions/workspaceTrustCommandRisk.js'
import {
  createWorkspaceTrustRiskContextQuery,
  type WorkspaceTrustRiskContextDependencies,
} from './workspaceTrustRiskContext.js'

function createDependencies(
  events: string[] = [],
  overrides: Partial<WorkspaceTrustRiskContextDependencies> = {},
): WorkspaceTrustRiskContextDependencies {
  return {
    bashToolName: 'Bash',
    hasProjectMcpServers: () => {
      events.push('mcp')
      return false
    },
    hasHooks: () => {
      events.push('hooks')
      return false
    },
    hasBashPermission: () => {
      events.push('bash-permission')
      return false
    },
    hasApiKeyHelper: () => {
      events.push('api-key-helper')
      return false
    },
    hasAwsCommands: () => {
      events.push('aws')
      return false
    },
    hasGcpCommands: () => {
      events.push('gcp')
      return false
    },
    hasOtelHeadersHelper: () => {
      events.push('otel')
      return false
    },
    hasDangerousEnvVars: () => {
      events.push('env')
      return false
    },
    isHomeDir: () => {
      events.push('home')
      return false
    },
    ...overrides,
  }
}

function command(
  overrides: Partial<WorkspaceTrustCommandDescriptor>,
): WorkspaceTrustCommandDescriptor {
  return {
    type: 'prompt',
    source: 'projectSettings',
    allowedTools: ['Bash'],
    ...overrides,
  }
}

describe('workspace trust risk context application query', () => {
  test('aggregates every risk fact in the established read order', () => {
    const events: string[] = []
    const dependencies = createDependencies(events, {
      hasProjectMcpServers: () => {
        events.push('mcp')
        return true
      },
      hasApiKeyHelper: () => {
        events.push('api-key-helper')
        return true
      },
      hasGcpCommands: () => {
        events.push('gcp')
        return true
      },
      hasDangerousEnvVars: () => {
        events.push('env')
        return true
      },
      isHomeDir: () => {
        events.push('home')
        return true
      },
    })
    const query = createWorkspaceTrustRiskContextQuery(dependencies)

    expect(
      query([
        command({
          loadedFrom: 'skills',
          source: 'localSettings',
        }),
      ]),
    ).toEqual({
      isHomeDir: true,
      hasMcpServers: true,
      hasHooks: false,
      hasBashExecution: true,
      hasApiKeyHelper: true,
      hasAwsCommands: false,
      hasGcpCommands: true,
      hasOtelHeadersHelper: false,
      hasDangerousEnvVars: true,
    })
    expect(events).toEqual([
      'mcp',
      'hooks',
      'bash-permission',
      'api-key-helper',
      'aws',
      'gcp',
      'otel',
      'env',
      'home',
    ])
  })

  test('combines settings, slash command, skill, and plugin Bash risks', () => {
    const cases: Array<{
      dependencies?: Partial<WorkspaceTrustRiskContextDependencies>
      commands?: WorkspaceTrustCommandDescriptor[]
      expected: boolean
    }> = [
      {
        dependencies: { hasBashPermission: () => true },
        expected: true,
      },
      {
        commands: [command({ loadedFrom: 'commands_DEPRECATED' })],
        expected: true,
      },
      {
        commands: [command({ loadedFrom: 'skills' })],
        expected: true,
      },
      {
        commands: [
          command({ loadedFrom: 'plugin', source: 'plugin' }),
        ],
        expected: true,
      },
      {
        commands: [
          command({
            loadedFrom: 'commands_DEPRECATED',
            allowedTools: ['Read'],
          }),
        ],
        expected: false,
      },
      { expected: false },
    ]

    for (const testCase of cases) {
      const query = createWorkspaceTrustRiskContextQuery(
        createDependencies([], testCase.dependencies),
      )
      expect(query(testCase.commands).hasBashExecution).toBe(
        testCase.expected,
      )
    }
  })

  test('forwards the composed Bash tool name to Domain rules', () => {
    const query = createWorkspaceTrustRiskContextQuery(
      createDependencies([], { bashToolName: 'Shell' }),
    )

    expect(
      query([
        command({
          loadedFrom: 'commands_DEPRECATED',
          allowedTools: ['Shell(run:*)'],
        }),
      ]).hasBashExecution,
    ).toBe(true)
    expect(
      query([
        command({ loadedFrom: 'commands_DEPRECATED' }),
      ]).hasBashExecution,
    ).toBe(false)
  })

  test('reads every adapter even when an earlier risk is present', () => {
    const events: string[] = []
    const query = createWorkspaceTrustRiskContextQuery(
      createDependencies(events, {
        hasProjectMcpServers: () => {
          events.push('mcp')
          return true
        },
        hasHooks: () => {
          events.push('hooks')
          return true
        },
        hasBashPermission: () => {
          events.push('bash-permission')
          return true
        },
      }),
    )

    query(undefined)

    expect(events).toEqual([
      'mcp',
      'hooks',
      'bash-permission',
      'api-key-helper',
      'aws',
      'gcp',
      'otel',
      'env',
      'home',
    ])
  })
})
