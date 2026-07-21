import { expect, test } from 'bun:test'
import { readFileSync } from 'fs'

test('Agent result production imports use the composed runtime', () => {
  const implementation = readFileSync(
    new URL('./implementation.tsx', import.meta.url),
    'utf8',
  ).split('//# sourceMappingURL', 1)[0]!
  const ui = readFileSync(
    new URL('./UI.tsx', import.meta.url),
    'utf8',
  ).split('//# sourceMappingURL', 1)[0]!
  const runtime = readFileSync(
    new URL('./presentationRuntime.tsx', import.meta.url),
    'utf8',
  )

  expect(implementation).toContain(
    "import { renderToolResultMessage } from './presentationRuntime.js'",
  )
  expect(implementation).not.toContain(
    'renderGroupedAgentToolUse, renderToolResultMessage,',
  )
  expect(ui).toContain(
    "export { renderToolResultMessage } from './presentationRuntime.js'",
  )
  expect(ui).not.toContain('function VerboseAgentTranscript')
  expect(ui).not.toContain('createAssistantMessage')
  expect(ui).not.toContain('formatDuration')
  expect(runtime).toContain(
    "from '../../presentation/agents/AgentToolResult.js'",
  )
  expect(runtime).toContain('showPromptDumpPath: "external" === \'ant\'')
  expect(runtime).toContain('getDisplayPath(getDumpPromptsPath(agentId))')
})

test('Agent UI preserves the composed result function identity', async () => {
  const [ui, runtime] = await Promise.all([
    import('./UI.js'),
    import('./presentationRuntime.js'),
  ])

  expect(ui.renderToolResultMessage).toBe(runtime.renderToolResultMessage)
})
