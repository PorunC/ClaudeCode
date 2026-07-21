import { expect, test } from 'bun:test'
import { readFileSync } from 'fs'
import { z } from 'zod/v4'

function toolProgress(
  toolName: string,
  input: Record<string, unknown>,
): unknown[] {
  return [
    {
      type: 'progress',
      uuid: 'tool-use',
      data: {
        type: 'agent_progress',
        message: {
          type: 'assistant',
          message: {
            content: [
              { type: 'tool_use', id: 'tool-1', name: toolName, input },
            ],
          },
        },
      },
    },
    {
      type: 'progress',
      uuid: 'tool-result',
      data: {
        type: 'agent_progress',
        message: {
          type: 'user',
          message: {
            content: [
              { type: 'tool_result', tool_use_id: 'tool-1', content: 'done' },
            ],
          },
        },
      },
    },
  ]
}

test('Agent progress Presentation owns rendering while runtime owns composition', () => {
  const presentation = readFileSync(
    new URL('../../presentation/agents/AgentToolProgress.tsx', import.meta.url),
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

  const presentationImports = new Bun.Transpiler({ loader: 'tsx' })
    .scanImports(presentation)
  expect(
    presentationImports.some(
      imported => imported.path === './agentProgressModel.js',
    ),
  ).toBeTrue()
  expect(presentation).toContain('calculateRunningAgentStats(progressMessages)')
  expect(presentation).toContain('countHiddenAgentToolUses(hiddenMessages)')
  expect(presentation).toContain('processAgentProgressMessages(progressMessages, {')
  expect(presentation).not.toContain("from '../../Tool.js'")
  expect(presentation).not.toContain("from '../../utils/")
  expect(presentation).not.toContain("from '../../bootstrap/")
  expect(runtime).toContain(
    "from '../../presentation/agents/AgentToolProgress.js'",
  )
  expect(runtime).toContain('const isAnt = "external" === \'ant\'')
  expect(runtime).toContain('isAnt,')
  expect(ui).toContain("from './presentationRuntime.js'")
  expect(ui).toContain(
    "renderToolUseProgressMessage,\n  renderToolUseRejectedMessage,",
  )
  expect(ui).not.toContain('calculateRunningAgentStats(progressMessages)')
  expect(ui).not.toContain('countHiddenAgentToolUses(hiddenMessages)')
  expect(ui).not.toContain('processAgentProgressMessages(progressMessages, {')
  expect(ui).not.toContain('isAnt: "external" === \'ant\'')
})

test('Agent runtime delegates last tool summary selection to presentation', () => {
  const source = readFileSync(
    new URL('./UI.tsx', import.meta.url),
    'utf8',
  ).split('//# sourceMappingURL', 1)[0]!
  const runtime = readFileSync(
    new URL('./presentationRuntime.tsx', import.meta.url),
    'utf8',
  )

  expect(runtime).toContain(
    "from '../../presentation/agents/agentToolSummaryModel.js'",
  )
  expect(runtime).toContain('selectLastAgentToolInfo(progressMessages, {')
  expect(runtime).toContain('formatSearchReadSummary:')
  expect(runtime).toContain('describeTool: toolUseBlock => {')
  expect(runtime).toContain('getSearchOrReadInfo(message, tools, toolUseByID)')
  expect(source).toContain('extractLastToolInfo')
  expect(source).not.toContain('selectLastAgentToolInfo(progressMessages, {')
  expect(source).not.toContain('formatSearchReadSummary:')
  expect(source).not.toContain('describeTool: toolUseBlock => {')
  expect(source).not.toContain('const toolUseByID = new Map')
  expect(source).not.toContain('progressMessages.findLast')
  expect(source).not.toContain('searchCount + readCount >= 2')
})

test('Agent UI preserves concrete tool summary formatting and fallback', async () => {
  const { extractLastToolInfo } = await import('./UI.js')
  const inspectTool = {
    name: 'Inspect',
    inputSchema: z.object({ path: z.string() }),
    userFacingName(input: { path?: string } | undefined) {
      return input?.path ? 'Inspect file' : 'Inspect'
    },
    getToolUseSummary(input: { path?: string } | undefined) {
      return input?.path ?? null
    },
    isSearchOrReadCommand() {
      return { isSearch: false, isRead: false }
    },
  }
  const tools = [inspectTool] as never

  expect(
    extractLastToolInfo(
      toolProgress('Inspect', { path: '/tmp/source.ts' }) as never,
      tools,
    ),
  ).toBe('Inspect file: /tmp/source.ts')
  expect(
    extractLastToolInfo(
      toolProgress('Inspect', { path: 42 }) as never,
      tools,
    ),
  ).toBe('Inspect')
  expect(
    extractLastToolInfo(
      toolProgress('MissingTool', {}) as never,
      tools,
    ),
  ).toBe('MissingTool')
})
