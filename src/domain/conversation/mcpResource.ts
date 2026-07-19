export type McpResourceInput = Readonly<{
  server: string
  uri: string
  content?:
    | Readonly<{
        contents?: ReadonlyArray<unknown>
      }>
    | null
}>

export type McpResourceTextBlock = Readonly<{
  type: 'text'
  text: string
}>

export type McpResourceProjection = Readonly<{
  content: string | McpResourceTextBlock[]
  shouldReportNoDisplayableContent: boolean
}>

/** Project MCP resource content without depending on the MCP or API SDKs. */
export function projectMcpResource(
  input: McpResourceInput,
): McpResourceProjection {
  const contents = input.content?.contents
  if (!contents || contents.length === 0) {
    return {
      content: `<mcp-resource server="${input.server}" uri="${input.uri}">(No content)</mcp-resource>`,
      shouldReportNoDisplayableContent: false,
    }
  }

  const blocks: McpResourceTextBlock[] = []
  for (const item of contents) {
    if (!item || typeof item !== 'object') continue
    const record = item as Record<string, unknown>

    if ('text' in record && typeof record.text === 'string') {
      blocks.push(
        { type: 'text', text: 'Full contents of resource:' },
        { type: 'text', text: record.text },
        {
          type: 'text',
          text: 'Do NOT read this resource again unless you think it may have changed, since you already have the full contents.',
        },
      )
    } else if ('blob' in record) {
      const mimeType =
        'mimeType' in record
          ? String(record.mimeType)
          : 'application/octet-stream'
      blocks.push({ type: 'text', text: `[Binary content: ${mimeType}]` })
    }
  }

  if (blocks.length > 0) {
    return {
      content: blocks,
      shouldReportNoDisplayableContent: false,
    }
  }

  return {
    content: `<mcp-resource server="${input.server}" uri="${input.uri}">(No displayable content)</mcp-resource>`,
    shouldReportNoDisplayableContent: true,
  }
}
