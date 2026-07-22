import { describe, expect, test } from 'bun:test'
import { projectReloadPluginsControlResponse } from './reloadControlResponse.js'

describe('reload plugins SDK control response', () => {
  test('filters and projects commands, agents, plugins, MCP, and errors', () => {
    const result = projectReloadPluginsControlResponse(
      {
        commands: [
          {
            name: 'hidden',
            userInvocable: false,
            argumentHint: '--hidden',
          },
          {
            name: 'visible',
            userInvocable: true,
            argumentHint: undefined,
          },
        ],
        agents: [
          {
            agentType: 'inherit-agent',
            whenToUse: 'inherit use',
            model: 'inherit',
          },
          {
            agentType: 'sonnet-agent',
            whenToUse: 'sonnet use',
            model: 'sonnet',
          },
        ],
        plugins: [{ name: 'demo', path: '/plugins/demo', source: 'user' }],
        error_count: 2,
      },
      {
        getCommandName: command => `/${command.name}`,
        formatDescriptionWithSource: command => `description:${command.name}`,
        mcpServers: [{ name: 'server', status: 'connected' }],
      },
    )

    expect(result).toEqual({
      commands: [
        {
          name: '/visible',
          description: 'description:visible',
          argumentHint: '',
        },
      ],
      agents: [
        {
          name: 'inherit-agent',
          description: 'inherit use',
          model: undefined,
        },
        {
          name: 'sonnet-agent',
          description: 'sonnet use',
          model: 'sonnet',
        },
      ],
      plugins: [
        { name: 'demo', path: '/plugins/demo', source: 'user' },
      ],
      mcpServers: [{ name: 'server', status: 'connected' }],
      error_count: 2,
    })
  })

  test('does not depend on CLI output or infrastructure access', async () => {
    const source = await Bun.file(
      new URL('./reloadControlResponse.ts', import.meta.url),
    ).text()

    expect(source).not.toContain('cli/')
    expect(source).not.toContain('infrastructure/')
    expect(source).not.toContain('process.')
    expect(source).not.toContain('Bun.')
  })
})
