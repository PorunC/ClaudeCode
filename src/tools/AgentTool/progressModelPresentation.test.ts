import { expect, test } from 'bun:test'
import { readFileSync } from 'fs'

test('Agent UI composes the pure progress model with the existing gate', () => {
  const source = readFileSync(
    new URL('./UI.tsx', import.meta.url),
    'utf8',
  ).split('//# sourceMappingURL', 1)[0]!
  expect(source).toContain(
    "from '../../presentation/agents/agentProgressModel.js'",
  )
  expect(source).toContain('isAnt: "external" === \'ant\'')
  expect(source).toContain('calculateRunningAgentStats(progressMessages)')
  expect(source).toContain('calculateCompletedAgentStats(progressMessages)')
  expect(source).toContain('countHiddenAgentToolUses(hiddenMessages)')
  expect(source).not.toContain('function hasProgressMessage')
  expect(source).not.toContain('function processProgressMessages')
  expect(source).not.toContain('function calculateAgentStats')
  expect(source).not.toContain("from '../../utils/array.js'")
})
