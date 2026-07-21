import { expect, test } from 'bun:test'
import { readFileSync } from 'fs'

test('Agent launch decisions are pure while runtime gates stay in the adapter', () => {
  const domain = readFileSync(
    new URL('../../domain/agents/agentLaunchPolicy.ts', import.meta.url),
    'utf8',
  )
  const implementation = readFileSync(
    new URL('./implementation.tsx', import.meta.url),
    'utf8',
  ).split('//# sourceMappingURL', 1)[0]!

  expect(domain).not.toMatch(/^import\s/m)
  expect(domain).not.toMatch(/\b(?:Bun|process|fetch|require)\b/)
  expect(domain).not.toContain('@anthropic-ai/sdk')
  expect(implementation).toContain(
    "from '../../domain/agents/agentLaunchPolicy.js'",
  )
  expect(implementation).toContain('resolveAgentAutoBackgroundMs({')
  expect(implementation.match(/isAgentBackgroundRequested\(\{/g)).toHaveLength(2)
  expect(implementation).toContain('const shouldRunAsync = shouldRunAgentAsync({')
  expect(implementation).toContain('getFeatureValue_CACHED_MAY_BE_STALE(')
  expect(implementation).toContain(
    'assistantForceAsync = feature(\'KAIROS\')',
  )
  expect(implementation).toContain(
    "const forceAsync = isForkSubagentEnabled();",
  )
})
