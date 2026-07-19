import { describe, expect, test } from 'bun:test'
import { projectMcpResource } from './mcpResource.js'

const input = {
  server: 'docs',
  uri: 'resource://guide',
}

describe('MCP resource domain projection', () => {
  test('distinguishes missing resource content from undisplayable content', () => {
    expect(projectMcpResource(input)).toEqual({
      content:
        '<mcp-resource server="docs" uri="resource://guide">(No content)</mcp-resource>',
      shouldReportNoDisplayableContent: false,
    })
    expect(projectMcpResource({ ...input, content: { contents: [] } })).toEqual(
      {
        content:
          '<mcp-resource server="docs" uri="resource://guide">(No content)</mcp-resource>',
        shouldReportNoDisplayableContent: false,
      },
    )

    expect(
      projectMcpResource({
        ...input,
        content: { contents: [null, 'plain', { mimeType: 'text/plain' }] },
      }),
    ).toEqual({
      content:
        '<mcp-resource server="docs" uri="resource://guide">(No displayable content)</mcp-resource>',
      shouldReportNoDisplayableContent: true,
    })
  })

  test('expands each text item into the established context blocks', () => {
    expect(
      projectMcpResource({
        ...input,
        content: {
          contents: [{ text: 'first' }, { text: 'second' }],
        },
      }),
    ).toEqual({
      content: [
        { type: 'text', text: 'Full contents of resource:' },
        { type: 'text', text: 'first' },
        {
          type: 'text',
          text: 'Do NOT read this resource again unless you think it may have changed, since you already have the full contents.',
        },
        { type: 'text', text: 'Full contents of resource:' },
        { type: 'text', text: 'second' },
        {
          type: 'text',
          text: 'Do NOT read this resource again unless you think it may have changed, since you already have the full contents.',
        },
      ],
      shouldReportNoDisplayableContent: false,
    })
  })

  test('projects binary metadata without exposing blob content', () => {
    expect(
      projectMcpResource({
        ...input,
        content: {
          contents: [
            { blob: 'secret' },
            { blob: 'secret', mimeType: 'image/png' },
            { blob: 'secret', mimeType: undefined },
          ],
        },
      }),
    ).toEqual({
      content: [
        { type: 'text', text: '[Binary content: application/octet-stream]' },
        { type: 'text', text: '[Binary content: image/png]' },
        { type: 'text', text: '[Binary content: undefined]' },
      ],
      shouldReportNoDisplayableContent: false,
    })
  })

  test('prefers valid text and falls back to blob for invalid text', () => {
    expect(
      projectMcpResource({
        ...input,
        content: {
          contents: [
            { text: 'visible', blob: 'ignored', mimeType: 'image/png' },
            { text: 42, blob: 'used', mimeType: 7 },
          ],
        },
      }),
    ).toEqual({
      content: [
        { type: 'text', text: 'Full contents of resource:' },
        { type: 'text', text: 'visible' },
        {
          type: 'text',
          text: 'Do NOT read this resource again unless you think it may have changed, since you already have the full contents.',
        },
        { type: 'text', text: '[Binary content: 7]' },
      ],
      shouldReportNoDisplayableContent: false,
    })
  })
})
