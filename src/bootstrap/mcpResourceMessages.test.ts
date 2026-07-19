import { describe, expect, test } from 'bun:test'
import {
  createMcpResourceMessages,
  getMcpResourceMessages,
  type McpResourceMessageDependencies,
} from './mcpResourceMessages.js'

function createDependencies(): {
  dependencies: McpResourceMessageDependencies
  reports: Array<[string, string]>
} {
  const reports: Array<[string, string]> = []
  return {
    reports,
    dependencies: {
      reportNoDisplayableContent(server, uri) {
        reports.push([server, uri])
      },
    },
  }
}

describe('MCP resource message composition', () => {
  test('does not report resources that have no content', () => {
    const { dependencies, reports } = createDependencies()
    const message = createMcpResourceMessages(
      { server: 'docs', uri: 'resource://empty', content: { contents: [] } },
      dependencies,
    )[0]!

    expect(reports).toEqual([])
    expect(message.isMeta).toBe(true)
    expect(message.message.content).toBe(
      '<system-reminder>\n' +
        '<mcp-resource server="docs" uri="resource://empty">(No content)</mcp-resource>\n' +
        '</system-reminder>',
    )
  })

  test('reports only the nonempty undisplayable fallback', () => {
    const { dependencies, reports } = createDependencies()
    const message = createMcpResourceMessages(
      {
        server: 'docs',
        uri: 'resource://binary',
        content: { contents: [{ unknown: true }] },
      },
      dependencies,
    )[0]!

    expect(reports).toEqual([['docs', 'resource://binary']])
    expect(message.message.content).toContain('(No displayable content)')
  })

  test('wraps every projected text block with the runtime composition', () => {
    const message = getMcpResourceMessages({
      server: 'docs',
      uri: 'resource://guide',
      content: { contents: [{ text: 'guide text' }] },
    })[0]!

    expect(message.message.content).toEqual([
      {
        type: 'text',
        text: '<system-reminder>\nFull contents of resource:\n</system-reminder>',
      },
      {
        type: 'text',
        text: '<system-reminder>\nguide text\n</system-reminder>',
      },
      {
        type: 'text',
        text:
          '<system-reminder>\n' +
          'Do NOT read this resource again unless you think it may have changed, since you already have the full contents.\n' +
          '</system-reminder>',
      },
    ])
  })
})
