import { expect, test } from 'bun:test'
import { readFileSync } from 'fs'

test('AgentTool facade and registry share the composed singleton', async () => {
  const implementation = await import('./implementation.js')
  const facade = await import('./AgentTool.js')
  const registry = await import('../../tools.js')

  expect(facade.AgentTool).toBe(implementation.AgentTool)
  expect(
    registry
      .getAllBaseTools()
      .find(tool => tool.name === implementation.AgentTool.name),
  ).toBe(implementation.AgentTool)
})

test('AgentTool implementation does not import the tool registry', () => {
  const source = readFileSync(
    new URL('./implementation.tsx', import.meta.url),
    'utf8',
  )

  expect(source).not.toContain("from '../../tools.js'")
})

test('AgentTool UI does not import the implementation', () => {
  const source = readFileSync(new URL('./UI.tsx', import.meta.url), 'utf8')
  const imports = new Bun.Transpiler({ loader: 'tsx' }).scanImports(source)

  expect(
    imports.some(
      imported =>
        imported.kind === 'import-statement' &&
        imported.path === './implementation.js',
    ),
  ).toBe(false)
})

test('AgentTool grouped UI uses the injected input parser', async () => {
  const { renderGroupedAgentToolUse } = await import('./UI.js')
  const input = { description: 'Inspect code', prompt: 'Review the module' }
  let parsedInput: unknown

  const rendered = renderGroupedAgentToolUse(
    [
      {
        param: { type: 'tool_use', id: 'agent-1', name: 'Agent', input },
        isResolved: false,
        isError: false,
        isInProgress: true,
        progressMessages: [],
      },
    ],
    { shouldAnimate: false, tools: [] },
    value => {
      parsedInput = value
      return { success: true, data: input }
    },
  )

  expect(parsedInput).toBe(input)
  expect(rendered).not.toBeNull()
})
