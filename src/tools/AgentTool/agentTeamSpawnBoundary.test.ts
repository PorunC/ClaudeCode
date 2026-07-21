import { expect, test } from 'bun:test'
import { readFileSync } from 'fs'

test('Agent Teams spawn rules stay in Domain while runtime context stays in the adapter', () => {
  const domain = readFileSync(
    new URL('../../domain/agents/agentTeamSpawnPolicy.ts', import.meta.url),
    'utf8',
  )
  const implementation = readFileSync(
    new URL('./implementation.tsx', import.meta.url),
    'utf8',
  ).split('//# sourceMappingURL', 1)[0]!

  expect(domain).not.toMatch(/^import\s/m)
  expect(domain).not.toMatch(/\b(?:Bun|fetch|require)\b|\bprocess\./)
  expect(domain).not.toContain('@anthropic-ai/sdk')
  expect(implementation).toContain(
    "from '../../domain/agents/agentTeamSpawnPolicy.js'",
  )
  expect(implementation).toContain('resolveAgentTeamName({')
  expect(implementation).toContain('validateNestedAgentTeamSpawn({')
  expect(implementation).toContain(
    'validateInProcessAgentBackgroundRequest({',
  )
  expect(implementation).toContain(
    'validateInProcessAgentDefinitionBackground({',
  )
  expect(implementation).not.toContain('function resolveTeamName(')
  expect(implementation).toContain('toolUseContext.spawnTeammate({')
})
