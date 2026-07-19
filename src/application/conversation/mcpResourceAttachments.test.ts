import { describe, expect, test } from 'bun:test'
import {
  getMcpResourceAttachments,
  type McpResourceAttachmentDependencies,
  type McpResourceAttachmentInput,
} from './mcpResourceAttachments.js'

type ResourceResult = { contents: Array<{ text: string }> }

function input(
  overrides: Partial<McpResourceAttachmentInput<ResourceResult>> = {},
): McpResourceAttachmentInput<ResourceResult> {
  return {
    content: '@docs:guide',
    clients: [
      {
        name: 'docs',
        connected: true,
        readResource: async () => ({ contents: [{ text: 'content' }] }),
      },
    ],
    resources: {
      docs: [{ uri: 'guide', name: 'Guide', description: 'A guide' }],
    },
    ...overrides,
  }
}

function dependencies(
  overrides: Partial<McpResourceAttachmentDependencies> = {},
): McpResourceAttachmentDependencies {
  return {
    reportSuccess: () => {},
    reportError: () => {},
    reportException: () => {},
    ...overrides,
  }
}

describe('MCP resource attachment application flow', () => {
  test('resolves a connected resource and preserves metadata', async () => {
    let successes = 0
    const result = await getMcpResourceAttachments(
      input(),
      dependencies({ reportSuccess: () => successes++ }),
    )

    expect(result).toEqual([
      {
        type: 'mcp_resource',
        server: 'docs',
        uri: 'guide',
        name: 'Guide',
        description: 'A guide',
        content: { contents: [{ text: 'content' }] },
      },
    ])
    expect(successes).toBe(1)
  })

  test('reports unavailable clients and resources without calling the client', async () => {
    let errors = 0
    let reads = 0
    const result = await getMcpResourceAttachments(
      input({
        clients: [
          {
            name: 'docs',
            connected: false,
            readResource: async () => {
              reads++
              return { contents: [] }
            },
          },
        ],
      }),
      dependencies({ reportError: () => errors++ }),
    )

    expect(result).toEqual([])
    expect(errors).toBe(1)
    expect(reads).toBe(0)
  })

  test('reports read failures and keeps the error payload out of the attachment', async () => {
    let errors = 0
    let reported: unknown
    const result = await getMcpResourceAttachments(
      input({
        clients: [
          {
            name: 'docs',
            connected: true,
            readResource: async () => {
              throw new Error('unavailable')
            },
          },
        ],
      }),
      dependencies({
        reportError: () => errors++,
        reportException: error => {
          reported = error
        },
      }),
    )

    expect(result).toEqual([])
    expect(errors).toBe(1)
    expect(reported).toBeInstanceOf(Error)
  })
})
