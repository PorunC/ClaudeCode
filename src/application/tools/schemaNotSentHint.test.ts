import { describe, expect, test } from 'bun:test'
import { buildSchemaNotSentHint } from './schemaNotSentHint.js'

const baseInput = {
  toolName: 'mcp__server__search',
  toolSearchEnabled: true,
  toolSearchAvailable: true,
  deferredTool: true,
  discoveredToolNames: new Set<string>(),
  toolSearchToolName: 'ToolSearch',
} as const

describe('schema-not-sent hint policy', () => {
  test('returns the established recovery message for an undiscovered deferred tool', () => {
    expect(buildSchemaNotSentHint(baseInput)).toBe(
      '\n\nThis tool\'s schema was not sent to the API — it was not in the discovered-tool set derived from message history. ' +
        'Without the schema in your prompt, typed parameters (arrays, numbers, booleans) get emitted as strings and the client-side parser rejects them. ' +
        'Load the tool first: call ToolSearch with query "select:mcp__server__search", then retry this call.',
    )
  })

  test('does not suggest loading when any dispatch precondition is false', () => {
    expect(
      buildSchemaNotSentHint({ ...baseInput, toolSearchEnabled: false }),
    ).toBeNull()
    expect(
      buildSchemaNotSentHint({ ...baseInput, toolSearchAvailable: false }),
    ).toBeNull()
    expect(
      buildSchemaNotSentHint({ ...baseInput, deferredTool: false }),
    ).toBeNull()
  })

  test('does not suggest loading a tool already discovered in history', () => {
    expect(
      buildSchemaNotSentHint({
        ...baseInput,
        discoveredToolNames: new Set(['mcp__server__search']),
      }),
    ).toBeNull()
  })

  test('uses the composed tool-search name and exact tool name in the hint', () => {
    expect(
      buildSchemaNotSentHint({
        ...baseInput,
        toolName: 'custom-tool',
        toolSearchToolName: 'SearchTools',
      }),
    ).toContain('call SearchTools with query "select:custom-tool"')
  })
})
