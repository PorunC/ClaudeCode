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
