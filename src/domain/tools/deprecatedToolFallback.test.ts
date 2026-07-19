import { describe, expect, test } from 'bun:test'
import { selectDeprecatedAliasFallback } from './deprecatedToolFallback.js'

type TestTool = {
  name: string
  aliases?: string[]
}

describe('deprecated tool fallback', () => {
  test('does not consult fallback resolution when the tool is available', () => {
    const availableTool: TestTool = { name: 'VisibleTool' }
    let fallbackCalls = 0

    const result = selectDeprecatedAliasFallback(
      availableTool,
      availableTool.name,
      () => {
        fallbackCalls += 1
        return { name: 'FallbackTool' }
      },
    )

    expect(result).toBe(availableTool)
    expect(fallbackCalls).toBe(0)
  })

  test('accepts a resolved tool only through its deprecated alias', () => {
    const fallbackTool: TestTool = {
      name: 'TaskStop',
      aliases: ['KillShell'],
    }
    const requestedNames: string[] = []

    const result = selectDeprecatedAliasFallback(
      undefined,
      'KillShell',
      toolName => {
        requestedNames.push(toolName)
        return fallbackTool
      },
    )

    expect(result).toBe(fallbackTool)
    expect(requestedNames).toEqual(['KillShell'])
  })

  test('rejects a hidden tool resolved by its primary name', () => {
    const fallbackTool: TestTool = {
      name: 'TaskStop',
      aliases: ['KillShell'],
    }

    expect(
      selectDeprecatedAliasFallback(
        undefined,
        fallbackTool.name,
        () => fallbackTool,
      ),
    ).toBeUndefined()
  })
})
