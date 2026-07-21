import { expect, test } from 'bun:test'
import { readFileSync } from 'fs'

test('Agent UI delegates grouped state derivation to presentation', () => {
  const source = readFileSync(
    new URL('./UI.tsx', import.meta.url),
    'utf8',
  ).split('//# sourceMappingURL', 1)[0]!

  expect(source).toContain(
    "from '../../presentation/agents/agentGroupModel.js'",
  )
  expect(source).toContain('buildAgentGroupViewModel(')
  expect(source).toContain('calculateStats: calculateCompletedAgentStats')
  expect(source).toContain('selectLastToolInfo: progressMessages =>')
  expect(source).toContain('getAgentDisplayType(')
  expect(source).not.toContain('const agentStats = toolUses.map')
  expect(source).not.toContain('const isTeammateSpawn')
  expect(source).not.toContain('const allSameType = agentStats')
  expect(source).not.toContain('function isCustomSubagentType')
})

test('Agent UI keeps the established user-facing name facade', async () => {
  const { userFacingName } = await import('./UI.js')

  expect(userFacingName(undefined)).toBe('Agent')
  expect(userFacingName({ subagent_type: 'general-purpose' })).toBe('Agent')
  expect(userFacingName({ subagent_type: 'worker' })).toBe('Agent')
  expect(userFacingName({ subagent_type: 'reviewer' })).toBe('reviewer')
})
