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
    "import { renderGroupedAgentToolUse, renderToolResultMessage, renderToolUseErrorMessage, renderToolUseProgressMessage, renderToolUseRejectedMessage } from './presentationRuntime.js'",
  )
  expect(implementation).toContain(
    "import { renderToolUseMessage, renderToolUseTag, userFacingName, userFacingNameBackgroundColor } from './UI.js'",
  )
  expect(implementation).not.toContain(
    "import { renderGroupedAgentToolUse, renderToolUseMessage",
  )
  expect(ui).toContain(
    "export {\n  renderToolResultMessage,\n  renderToolUseProgressMessage,",
  )
  expect(ui).not.toContain('function VerboseAgentTranscript')
  expect(ui).not.toContain('createAssistantMessage')
  expect(ui).not.toContain('formatDuration')
  expect(ui).not.toContain('getDumpPromptsPath')
  expect(ui).not.toContain('getDisplayPath')
  expect(implementation).not.toContain(
    'renderToolUseProgressMessage, renderToolUseRejectedMessage,',
  )
  expect(runtime).toContain(
    "from '../../presentation/agents/AgentToolResult.js'",
  )
  expect(runtime).toContain(
    "from '../../presentation/agents/AgentToolRejection.js'",
  )
  expect(runtime).toContain('const isAnt = "external" === \'ant\'')
  expect(runtime).toContain('showPromptDumpPath: isAnt')
  expect(runtime).toContain('getDisplayPath(getDumpPromptsPath(agentId))')
  expect(runtime.match(/const isAnt =/g)).toHaveLength(1)
})

test('Agent UI preserves the composed result function identity', async () => {
  const [ui, runtime] = await Promise.all([
    import('./UI.js'),
    import('./presentationRuntime.js'),
  ])

  expect(ui.renderToolResultMessage).toBe(runtime.renderToolResultMessage)
})

test('Agent UI keeps the rejected renderer facade callable with its legacy signature', async () => {
  const { renderToolUseRejectedMessage } = await import('./UI.js')
  const rendered = renderToolUseRejectedMessage(
    {
      description: 'Review changes',
      prompt: 'Review the current worktree',
      subagent_type: 'reviewer',
    },
    {
      columns: 80,
      messages: [],
      theme: 'dark',
      progressMessagesForMessage: [],
      tools: [],
      verbose: false,
    },
    () => null,
  )

  expect(rendered).not.toBeNull()
})

test('Agent UI re-exports the composed progress and rejection renderers', async () => {
  const [ui, runtime] = await Promise.all([
    import('./UI.js'),
    import('./presentationRuntime.js'),
  ])

  expect(ui.renderToolUseProgressMessage).toBe(
    runtime.renderToolUseProgressMessage,
  )
  expect(ui.renderToolUseRejectedMessage).toBe(
    runtime.renderToolUseRejectedMessage,
  )
})
