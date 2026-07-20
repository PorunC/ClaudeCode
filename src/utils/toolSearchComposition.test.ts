import { afterEach, describe, expect, test } from 'bun:test'
import { readFileSync } from 'fs'
import type { Tool, ToolPermissionContext, Tools } from '../Tool.js'
import {
  getAutoToolSearchCharThreshold,
  isToolSearchEnabled,
} from './toolSearch.js'

const TEST_MODEL = 'tool-search-composition-model'

const originalToolSearch = process.env.ENABLE_TOOL_SEARCH
const originalDisableBetas =
  process.env.CLAUDE_CODE_DISABLE_EXPERIMENTAL_BETAS
const originalApiKey = process.env.ANTHROPIC_API_KEY

afterEach(() => {
  if (originalToolSearch === undefined) {
    delete process.env.ENABLE_TOOL_SEARCH
  } else {
    process.env.ENABLE_TOOL_SEARCH = originalToolSearch
  }
  if (originalDisableBetas === undefined) {
    delete process.env.CLAUDE_CODE_DISABLE_EXPERIMENTAL_BETAS
  } else {
    process.env.CLAUDE_CODE_DISABLE_EXPERIMENTAL_BETAS = originalDisableBetas
  }
  if (originalApiKey === undefined) {
    delete process.env.ANTHROPIC_API_KEY
  } else {
    process.env.ANTHROPIC_API_KEY = originalApiKey
  }
})

function enableAutoToolSearch(): void {
  process.env.ENABLE_TOOL_SEARCH = 'auto:1'
  process.env.ANTHROPIC_API_KEY = 'test-key'
  delete process.env.CLAUDE_CODE_DISABLE_EXPERIMENTAL_BETAS
}

function tool(name: string, options: Partial<Tool> = {}): Tool {
  return {
    name,
    prompt: async () => '',
    ...options,
  } as Tool
}

function permissionContext(): Promise<ToolPermissionContext> {
  return Promise.resolve({} as ToolPermissionContext)
}

function toolSet(name: string, prompt?: () => Promise<string>): Tools {
  return [
    tool('ToolSearch'),
    tool(name, {
      shouldDefer: true,
      prompt: prompt ?? (async () => ''),
    }),
  ]
}

describe('tool search token-count composition', () => {
  test('uses the injected counter and removes the shared API overhead', async () => {
    enableAutoToolSearch()
    const threshold = getAutoToolSearchCharThreshold(TEST_MODEL) / 2.5
    const tools = toolSet('InjectedCounterBoundaryTool')
    let receivedTools: readonly Tool[] | undefined

    const enabled = await isToolSearchEnabled(
      TEST_MODEL,
      tools,
      permissionContext,
      [],
      'composition-test',
      async countedTools => {
        receivedTools = countedTools
        return threshold + 499
      },
    )

    expect(receivedTools?.map(item => item.name)).toEqual([
      'InjectedCounterBoundaryTool',
    ])
    expect(enabled).toBe(false)
  })

  test.each([
    ['zero result', async () => 0],
    ['counter failure', async () => Promise.reject(new Error('unavailable'))],
  ])(
    'falls back to character estimation after a %s',
    async (suffix, counter) => {
      enableAutoToolSearch()
      let promptCalls = 0
      const tools = toolSet(`FallbackBoundaryTool-${suffix}`, async () => {
        promptCalls += 1
        return ''
      })

      const enabled = await isToolSearchEnabled(
        TEST_MODEL,
        tools,
        permissionContext,
        [],
        'composition-test',
        counter,
      )

      expect(promptCalls).toBe(1)
      expect(enabled).toBe(false)
    },
  )

  test('requires repository callers to compose token counting explicitly', () => {
    const toolSearchSource = readFileSync(
      new URL('./toolSearch.ts', import.meta.url),
      'utf8',
    )
    const imports = new Bun.Transpiler({ loader: 'ts' }).scanImports(
      toolSearchSource,
    )

    expect(
      imports.some(
        imported =>
          imported.kind === 'import-statement' && imported.path === './api.js',
      ),
    ).toBe(false)
    expect(
      imports.some(
        imported =>
          imported.kind !== 'import-statement' && imported.path === './api.js',
      ),
    ).toBe(false)

    const boundaries = [
      ['../services/api/claude.ts', "'query'"],
      ['../services/compact/compactCore.ts', "'compact'"],
      ['./contextUsageAnalysis.ts', "'analyzeBuiltIn'"],
      ['./contextUsageAnalysis.ts', "'analyzeMcp'"],
    ] as const
    for (const [path, source] of boundaries) {
      const caller = readFileSync(new URL(path, import.meta.url), 'utf8')
      expect(caller.replace(/\s+/g, ' ')).toContain(
        `${source}, countToolDefinitionTokens,`,
      )
    }
  })
})
