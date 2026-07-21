import { expect, test } from 'bun:test'
import { readFileSync } from 'fs'

test('Agent selection keeps route and orchestration owners below the Tool adapter', () => {
  const domain = readFileSync(
    new URL('../../domain/agents/agentSelectionPolicy.ts', import.meta.url),
    'utf8',
  )
  const application = readFileSync(
    new URL('../../application/agents/selectAgentForLaunch.ts', import.meta.url),
    'utf8',
  )
  const implementation = readFileSync(
    new URL('./implementation.tsx', import.meta.url),
    'utf8',
  ).split('//# sourceMappingURL', 1)[0]!

  expect(domain).not.toMatch(/^import\s/m)
  expect(domain).not.toMatch(/\b(?:Bun|process|fetch|require)\b/)
  expect(application).toContain(
    "from '../../domain/agents/agentSelectionPolicy.js'",
  )
  expect(application).not.toMatch(/\b(?:Bun|process|fetch|require)\b/)
  expect(application).not.toContain('@anthropic-ai/sdk')
  expect(implementation).toContain(
    "from '../../application/agents/selectAgentForLaunch.js'",
  )
  expect(implementation).toContain('const agentSelection = selectAgentForLaunch({')
  expect(implementation).not.toContain('const effectiveType =')
  expect(implementation).not.toContain('const agentExistsButDenied =')
})
