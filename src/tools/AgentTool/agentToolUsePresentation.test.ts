import { expect, test } from 'bun:test'
import { readFileSync } from 'fs'

test('Agent tool-use Presentation owns rendering while runtime owns adapters', () => {
  const presentation = readFileSync(
    new URL('../../presentation/agents/AgentToolUse.tsx', import.meta.url),
    'utf8',
  )
  const runtime = readFileSync(
    new URL('./presentationRuntime.tsx', import.meta.url),
    'utf8',
  )
  const ui = readFileSync(
    new URL('./UI.tsx', import.meta.url),
    'utf8',
  ).split('//# sourceMappingURL', 1)[0]!
  const implementation = readFileSync(
    new URL('./implementation.tsx', import.meta.url),
    'utf8',
  ).split('//# sourceMappingURL', 1)[0]!

  expect(presentation).toContain('renderAgentToolUseMessage(')
  expect(presentation).toContain('renderAgentToolUseTag<TModel>(')
  expect(presentation).toContain('getAgentToolUserFacingName(')
  expect(presentation).toContain(
    'getAgentToolUserFacingBackgroundColor<TColor>(',
  )
  expect(presentation).not.toContain("from '../../utils/")
  expect(runtime).toContain(
    "from '../../presentation/agents/AgentToolUse.js'",
  )
  expect(runtime).toContain('getMainModel: getMainLoopModel')
  expect(runtime).toContain('parseModel: parseUserSpecifiedModel')
  expect(runtime).toContain('getAgentColor')
  expect(ui).toContain('renderToolUseMessage')
  expect(ui).toContain('userFacingNameBackgroundColor')
  expect(ui).not.toContain('getMainLoopModel')
  expect(ui).not.toContain('parseUserSpecifiedModel')
  expect(ui).not.toContain('getAgentColor')
  expect(implementation).toContain(
    "from './presentationRuntime.js'",
  )
  expect(implementation).not.toContain("from './UI.js'")
})

test('Agent UI preserves tool-use facade identities', async () => {
  const [ui, runtime] = await Promise.all([
    import('./UI.js'),
    import('./presentationRuntime.js'),
  ])

  expect(ui.renderToolUseMessage).toBe(runtime.renderToolUseMessage)
  expect(ui.renderToolUseTag).toBe(runtime.renderToolUseTag)
  expect(ui.userFacingName).toBe(runtime.userFacingName)
  expect(ui.userFacingNameBackgroundColor).toBe(
    runtime.userFacingNameBackgroundColor,
  )
})
