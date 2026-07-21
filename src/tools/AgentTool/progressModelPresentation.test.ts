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

test('Agent UI delegates last tool summary selection to presentation', () => {
  const source = readFileSync(
    new URL('./UI.tsx', import.meta.url),
    'utf8',
  ).split('//# sourceMappingURL', 1)[0]!

  expect(source).toContain(
    "from '../../presentation/agents/agentToolSummaryModel.js'",
  )
  expect(source).toContain('selectLastAgentToolInfo(progressMessages, {')
  expect(source).toContain('formatSearchReadSummary:')
  expect(source).toContain('describeTool: toolUseBlock => {')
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
