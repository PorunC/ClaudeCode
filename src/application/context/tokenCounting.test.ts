import { describe, expect, test } from 'bun:test'
import {
  countToolDefinitionTokens,
  countTokensWithFallback,
  type TokenFallbackDependencies,
} from './tokenCounting.js'

type Message = { text: string }
type ToolSchema = { name: string }

function createFallbackDependencies(
  overrides: Partial<TokenFallbackDependencies<Message, ToolSchema>> = {},
): TokenFallbackDependencies<Message, ToolSchema> {
  return {
    countPrimary: async () => 10,
    countFallback: async () => 20,
    errorMessage: error =>
      error instanceof Error ? error.message : String(error),
    logDebug: () => {},
    logError: () => {},
    ...overrides,
  }
}

describe('context token counting application flow', () => {
  test('returns a primary count without invoking the fallback', async () => {
    const events: string[] = []
    const result = await countTokensWithFallback(
      [{ text: 'message' }],
      [{ name: 'Read' }],
      createFallbackDependencies({
        countPrimary: async () => {
          events.push('primary')
          return 12
        },
        countFallback: async () => {
          events.push('fallback')
          return 20
        },
      }),
    )

    expect(result).toBe(12)
    expect(events).toEqual(['primary'])
  })

  test('logs a null primary result before using the fallback', async () => {
    const debug: string[] = []
    const result = await countTokensWithFallback(
      [],
      [{ name: 'Read' }, { name: 'Write' }],
      createFallbackDependencies({
        countPrimary: async () => null,
        countFallback: async () => 22,
        logDebug: message => debug.push(message),
      }),
    )

    expect(result).toBe(22)
    expect(debug).toEqual([
      'countTokensWithFallback: API returned null, trying haiku fallback (2 tools)',
    ])
  })

  test('reports both endpoint failures and returns null', async () => {
    const primaryError = new Error('primary failed')
    const fallbackError = new Error('fallback failed')
    const debug: string[] = []
    const errors: unknown[] = []
    const result = await countTokensWithFallback(
      [],
      [],
      createFallbackDependencies({
        countPrimary: async () => {
          throw primaryError
        },
        countFallback: async () => {
          throw fallbackError
        },
        logDebug: message => debug.push(message),
        logError: error => errors.push(error),
      }),
    )

    expect(result).toBeNull()
    expect(debug).toEqual([
      'countTokensWithFallback: API failed: primary failed',
      'countTokensWithFallback: haiku fallback failed: fallback failed',
    ])
    expect(errors).toEqual([primaryError, fallbackError])
  })

  test('projects all tool schemas with the supplied runtime context', async () => {
    const tools = [{ name: 'Read' }, { name: 'Write' }]
    const agents = [{ name: 'agent' }]
    const permissionContext = { mode: 'default' }
    const projected: string[] = []
    let countedSchemas: unknown
    const result = await countToolDefinitionTokens(
      {
        tools,
        getToolPermissionContext: async () => permissionContext,
        agents,
        model: 'claude-test',
      },
      {
        projectToolSchema: async (tool, context) => {
          expect(context.tools).toBe(tools)
          expect(context.agents).toBe(agents)
          expect(context.model).toBe('claude-test')
          expect(await context.getToolPermissionContext()).toBe(
            permissionContext,
          )
          projected.push(tool.name)
          return { name: tool.name }
        },
        countSchemas: async schemas => {
          countedSchemas = schemas
          return 44
        },
        logDebug: () => {},
      },
    )

    expect(result).toBe(44)
    expect(projected).toEqual(['Read', 'Write'])
    expect(countedSchemas).toEqual([{ name: 'Read' }, { name: 'Write' }])
  })

  test('preserves unavailable-count diagnostics and zero fallback', async () => {
    const debug: string[] = []
    const result = await countToolDefinitionTokens(
      {
        tools: [{ name: 'Read' }],
        getToolPermissionContext: async () => ({ mode: 'default' }),
        agents: [],
      },
      {
        projectToolSchema: async tool => ({ name: tool.name }),
        countSchemas: async () => null,
        logDebug: message => debug.push(message),
      },
    )

    expect(result).toBe(0)
    expect(debug).toEqual([
      'countToolDefinitionTokens returned null for 1 tools: Read',
    ])
  })
})
