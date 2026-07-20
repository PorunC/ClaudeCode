import { expect, test } from 'bun:test'
import { readFileSync } from 'fs'
import { configureAgentTeamTools } from '../bootstrap/agentTeamTools.js'
import { getAllBaseTools } from '../tools.js'
import { TeamCreateTool } from './TeamCreateTool/TeamCreateTool.js'
import { TeamDeleteTool } from './TeamDeleteTool/TeamDeleteTool.js'

test('agent-team registry composition preserves tool identity and order', () => {
  const previousUserType = process.env.USER_TYPE
  process.env.USER_TYPE = 'ant'

  try {
    const tools = getAllBaseTools()
    const createIndex = tools.indexOf(TeamCreateTool)
    const deleteIndex = tools.indexOf(TeamDeleteTool)

    expect(createIndex).toBeGreaterThan(-1)
    expect(deleteIndex).toBe(createIndex + 1)
  } finally {
    if (previousUserType === undefined) delete process.env.USER_TYPE
    else process.env.USER_TYPE = previousUserType
  }
})

test('bootstrap composition preserves tool identity and order', () => {
  configureAgentTeamTools()
  const previousUserType = process.env.USER_TYPE
  process.env.USER_TYPE = 'ant'

  try {
    const tools = getAllBaseTools()
    const createIndex = tools.indexOf(TeamCreateTool)

    expect(createIndex).toBeGreaterThan(-1)
    expect(tools[createIndex + 1]).toBe(TeamDeleteTool)
  } finally {
    if (previousUserType === undefined) delete process.env.USER_TYPE
    else process.env.USER_TYPE = previousUserType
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
  ).toBe(true)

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
