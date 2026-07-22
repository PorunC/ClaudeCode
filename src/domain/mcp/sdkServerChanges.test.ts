import { describe, expect, test } from 'bun:test'
import { planMcpSdkServerChanges } from './sdkServerChanges.js'

describe('SDK MCP server change domain policy', () => {
  test('plans additions and removals in their respective config orders', () => {
    expect(
      planMcpSdkServerChanges(
        { oldFirst: {}, retained: {}, oldSecond: {} },
        { retained: {}, newFirst: {}, newSecond: {} },
      ),
    ).toEqual({
      added: ['newFirst', 'newSecond'],
      removed: ['oldFirst', 'oldSecond'],
    })
  })

  test('returns empty changes for identical names', () => {
    expect(
      planMcpSdkServerChanges({ alpha: { value: 1 } }, { alpha: { value: 2 } }),
    ).toEqual({ added: [], removed: [] })
  })

  test('has no SDK, runtime, Application, CLI, or service dependencies', async () => {
    const source = await Bun.file(
      new URL('./sdkServerChanges.ts', import.meta.url),
    ).text()

    expect(source).not.toContain('@modelcontextprotocol/sdk')
    expect(source).not.toContain('application/')
    expect(source).not.toContain('services/')
    expect(source).not.toContain('cli/')
    expect(source).not.toContain('process.')
    expect(source).not.toContain('Bun.')
  })
})
