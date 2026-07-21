import { expect, test } from 'bun:test'
import { readFileSync } from 'fs'
import { hasRequiredMcpServers } from './loadAgentsDir.js'

test('Agent MCP readiness keeps Domain/Application owners behind compatibility wiring', () => {
  const domain = readFileSync(
    new URL('../../domain/agents/agentMcpRequirements.ts', import.meta.url),
    'utf8',
  )
  const application = readFileSync(
    new URL('../../application/agents/agentMcpReadiness.ts', import.meta.url),
    'utf8',
  )
  const implementation = readFileSync(
    new URL('./implementation.tsx', import.meta.url),
    'utf8',
  ).split('//# sourceMappingURL', 1)[0]!
  const loadAgents = readFileSync(
    new URL('./loadAgentsDir.ts', import.meta.url),
    'utf8',
  ).split('//# sourceMappingURL', 1)[0]!

  expect(domain).not.toMatch(/^import\s/m)
  expect(domain).not.toMatch(/\b(?:Bun|process|fetch|require)\b/)
  expect(domain).not.toContain('@anthropic-ai/sdk')
  expect(application).toContain(
    "from '../../domain/agents/agentMcpRequirements.js'",
  )
  expect(application).not.toMatch(/\b(?:Bun|process|fetch|require)\b/)
  expect(application).not.toContain('@anthropic-ai/sdk')
  expect(implementation).toContain(
    "from '../../application/agents/agentMcpReadiness.js'",
  )
  expect(implementation).toContain('waitForAgentMcpReadiness({')
  expect(implementation).not.toContain('const hasPendingRequiredServers')
  expect(implementation).not.toContain('const serversWithTools: string[]')
  expect(loadAgents).toContain(
    "from '../../domain/agents/agentMcpRequirements.js'",
  )

  expect(
    hasRequiredMcpServers(
      { requiredMcpServers: ['Slack'] } as never,
      ['team-slack'],
    ),
  ).toBe(true)
})
