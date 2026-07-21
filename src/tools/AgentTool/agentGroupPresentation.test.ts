import { expect, test } from 'bun:test'
import { readFileSync } from 'fs'

test('Agent group presentation has a Presentation implementation and UI facade', () => {
  const source = readFileSync(
    new URL('./UI.tsx', import.meta.url),
    'utf8',
  ).split('//# sourceMappingURL', 1)[0]!
  const presentation = readFileSync(
    new URL('../../presentation/agents/AgentToolGroup.tsx', import.meta.url),
    'utf8',
  )
  const runtime = readFileSync(
    new URL('./presentationRuntime.tsx', import.meta.url),
    'utf8',
  )
  const presentationImports = new Bun.Transpiler({ loader: 'tsx' })
    .scanImports(presentation)

  expect(source).toContain('renderGroupedAgentToolUse')
  expect(source).toContain('extractLastToolInfo')
  expect(presentation).toContain('buildAgentGroupViewModel(')
  expect(
    presentationImports.some(
      imported => imported.path === './agentGroupModel.js',
    ),
  ).toBeTrue()
  expect(runtime).toContain('renderAgentToolGroup(')
  expect(runtime).toContain('export function renderGroupedAgentToolUse(')
  expect(source).not.toContain('buildAgentGroupViewModel(')
  expect(source).not.toContain('getAgentDisplayType(')
  expect(source).not.toContain('calculateStats: calculateCompletedAgentStats')
  expect(source).not.toContain('selectLastToolInfo: progressMessages =>')
  expect(source).not.toContain('const agentStats = toolUses.map')
  expect(source).not.toContain('const isTeammateSpawn')
  expect(source).not.toContain('const allSameType = agentStats')
  expect(source).not.toContain('function isCustomSubagentType')
})

test('Agent UI preserves the grouped renderer facade identity', async () => {
  const [ui, runtime] = await Promise.all([
    import('./UI.js'),
    import('./presentationRuntime.js'),
  ])

  expect(ui.renderGroupedAgentToolUse).toBe(runtime.renderGroupedAgentToolUse)
  expect(ui.extractLastToolInfo).toBe(runtime.extractLastToolInfo)
})

test('Agent UI keeps the established user-facing name facade', async () => {
  const { userFacingName } = await import('./UI.js')

  expect(userFacingName(undefined)).toBe('Agent')
  expect(userFacingName({ subagent_type: 'general-purpose' })).toBe('Agent')
  expect(userFacingName({ subagent_type: 'worker' })).toBe('Agent')
  expect(userFacingName({ subagent_type: 'reviewer' })).toBe('reviewer')
})
