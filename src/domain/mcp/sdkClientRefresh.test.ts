import { describe, expect, test } from 'bun:test'
import { planMcpSdkClientRefresh } from './sdkClientRefresh.js'

describe('SDK MCP client refresh domain policy', () => {
  test('skips refresh when connected clients match configured servers', () => {
    expect(
      planMcpSdkClientRefresh(
        ['alpha', 'beta'],
        [
          { name: 'alpha', status: 'connected' },
          { name: 'beta', status: 'connected' },
        ],
      ),
    ).toEqual({
      shouldRefresh: false,
      cleanupClientIndexes: [],
      allServerNames: ['alpha', 'beta'],
    })
  })

  test('plans cleanup and stable publication names for additions and removals', () => {
    expect(
      planMcpSdkClientRefresh(
        ['keep', 'added'],
        [
          { name: 'removed', status: 'connected' },
          { name: 'keep', status: 'connected' },
        ],
      ),
    ).toEqual({
      shouldRefresh: true,
      cleanupClientIndexes: [0],
      allServerNames: ['removed', 'keep', 'added'],
    })
  })

  test('retries pending and failed clients without cleaning them', () => {
    expect(
      planMcpSdkClientRefresh(
        ['alpha', 'beta'],
        [
          { name: 'alpha', status: 'pending' },
          { name: 'beta', status: 'failed' },
        ],
      ),
    ).toEqual({
      shouldRefresh: true,
      cleanupClientIndexes: [],
      allServerNames: ['alpha', 'beta'],
    })
  })

  test('preserves duplicate client cleanup indexes while deduplicating names', () => {
    expect(
      planMcpSdkClientRefresh(
        [],
        [
          { name: 'removed', status: 'connected' },
          { name: 'removed', status: 'connected' },
          { name: 'removed', status: 'failed' },
        ],
      ),
    ).toEqual({
      shouldRefresh: true,
      cleanupClientIndexes: [0, 1],
      allServerNames: ['removed'],
    })
  })

  test('has no runtime, SDK, Application, or service dependencies', async () => {
    const source = await Bun.file(
      new URL('./sdkClientRefresh.ts', import.meta.url),
    ).text()

    expect(source).not.toContain('@modelcontextprotocol/sdk')
    expect(source).not.toContain('application/')
    expect(source).not.toContain('services/')
    expect(source).not.toContain('process.')
    expect(source).not.toContain('Bun.')
  })
})
