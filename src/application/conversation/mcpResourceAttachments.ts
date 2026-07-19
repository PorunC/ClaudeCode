import { extractMcpResourceMentions } from '../../domain/conversation/mentions.js'

export type McpResourceInfo = Readonly<{
  uri: string
  name?: string
  description?: string
}>

export type McpResourceClient<ReadResult> = Readonly<{
  name: string
  connected: boolean
  readResource?: (uri: string) => Promise<ReadResult>
}>

export type McpResourceAttachment<ReadResult> = {
  type: 'mcp_resource'
  server: string
  uri: string
  name: string
  description?: string
  content: ReadResult
}

export type McpResourceAttachmentInput<ReadResult> = Readonly<{
  content: string
  clients: readonly McpResourceClient<ReadResult>[]
  resources: Readonly<Record<string, readonly McpResourceInfo[]>>
}>

export type McpResourceAttachmentDependencies = Readonly<{
  reportSuccess(): void
  reportError(): void
  reportException(error: unknown): void
}>

/** Resolve @server:uri mentions through the composed MCP client adapters. */
export async function getMcpResourceAttachments<ReadResult>(
  input: McpResourceAttachmentInput<ReadResult>,
  dependencies: McpResourceAttachmentDependencies,
): Promise<McpResourceAttachment<ReadResult>[]> {
  const resourceMentions = extractMcpResourceMentions(input.content)
  if (resourceMentions.length === 0) return []

  const results = await Promise.all(
    resourceMentions.map(async mention => {
      try {
        const [serverName, ...uriParts] = mention.split(':')
        const uri = uriParts.join(':')

        if (!serverName || !uri) {
          dependencies.reportError()
          return null
        }

        const client = input.clients.find(item => item.name === serverName)
        if (!client?.connected || !client.readResource) {
          dependencies.reportError()
          return null
        }

        const resourceInfo = (input.resources[serverName] ?? []).find(
          resource => resource.uri === uri,
        )
        if (!resourceInfo) {
          dependencies.reportError()
          return null
        }

        try {
          const content = await client.readResource(uri)
          dependencies.reportSuccess()
          return {
            type: 'mcp_resource' as const,
            server: serverName,
            uri,
            name: resourceInfo.name || uri,
            description: resourceInfo.description,
            content,
          }
        } catch (error) {
          dependencies.reportError()
          dependencies.reportException(error)
          return null
        }
      } catch {
        dependencies.reportError()
        return null
      }
    }),
  )

  return results.filter(
    (result): result is NonNullable<typeof result> => result !== null,
  )
}
