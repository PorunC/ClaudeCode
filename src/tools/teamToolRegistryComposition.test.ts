import { expect, test } from 'bun:test'
import { readFileSync } from 'fs'
import { configureAgentTeamTools } from '../bootstrap/agentTeamTools.js'
import { getAllBaseTools } from '../tools.js'
import { TeamCreateTool } from './TeamCreateTool/TeamCreateTool.js'
import { TeamDeleteTool } from './TeamDeleteTool/TeamDeleteTool.js'

test('agent-team tools require composition only when their gate is enabled', () => {
  const previousUserType = process.env.USER_TYPE
  const previousOptIn = process.env.CLAUDE_CODE_EXPERIMENTAL_AGENT_TEAMS

  try {
    process.env.USER_TYPE = 'external'
    delete process.env.CLAUDE_CODE_EXPERIMENTAL_AGENT_TEAMS
    expect(() => getAllBaseTools()).not.toThrow()

    process.env.USER_TYPE = 'ant'
    expect(() => getAllBaseTools()).toThrow(
      'Agent team tool runtime was not configured',
    )

    configureAgentTeamTools()
    const tools = getAllBaseTools()
    const createIndex = tools.indexOf(TeamCreateTool)

    expect(tools[createIndex]).toBe(TeamCreateTool)
    expect(tools[createIndex + 1]).toBe(TeamDeleteTool)
  } finally {
    if (previousUserType === undefined) delete process.env.USER_TYPE
    else process.env.USER_TYPE = previousUserType
    if (previousOptIn === undefined) {
      delete process.env.CLAUDE_CODE_EXPERIMENTAL_AGENT_TEAMS
    } else {
      process.env.CLAUDE_CODE_EXPERIMENTAL_AGENT_TEAMS = previousOptIn
    }
  }
})

test('bootstrap owns the production provider for every tool entrypoint', () => {
  const registrySource = readFileSync(
    new URL('../tools.ts', import.meta.url),
    'utf8',
  )
  const registryImports = new Bun.Transpiler({ loader: 'ts' }).scanImports(
    registrySource,
  )

  expect(
    registryImports.some(
      imported =>
        imported.kind === 'require-call' &&
        imported.path === './tools/TeamCreateTool/TeamCreateTool.js',
    ),
  ).toBe(false)

  const compositionSource = readFileSync(
    new URL('../bootstrap/agentTeamTools.ts', import.meta.url),
    'utf8',
  )
  expect(compositionSource).toContain('configureAgentTeamToolProvider(() => [')
  expect(compositionSource).toContain(
    '../tools/TeamCreateTool/TeamCreateTool.js',
  )
  expect(compositionSource).toContain(
    '../tools/TeamDeleteTool/TeamDeleteTool.js',
  )

  const mainSource = readFileSync(
    new URL('../main.tsx', import.meta.url),
    'utf8',
  )
  expect(mainSource).toContain('configureAgentTeamTools();')

  const mcpSource = readFileSync(
    new URL('../entrypoints/mcp.ts', import.meta.url),
    'utf8',
  )
  expect(mcpSource).toContain('configureAgentTeamTools()')
})
