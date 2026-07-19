import type { ContentBlockParam } from '@anthropic-ai/sdk/resources/index.mjs'
import {
  projectMcpResource,
  type McpResourceInput,
} from '../domain/conversation/mcpResource.js'
import { wrapMessagesInSystemReminder } from '../domain/conversation/systemReminder.js'
import { createUserMessage } from '../infrastructure/messages/createUserMessage.js'
import type { UserMessage } from '../types/message.js'
import { logMCPDebug } from '../utils/log.js'

export type McpResourceMessageDependencies = Readonly<{
  reportNoDisplayableContent(server: string, uri: string): void
}>

const mcpResourceMessageDependencies: McpResourceMessageDependencies = {
  reportNoDisplayableContent(server, uri) {
    logMCPDebug(
      server,
      `No displayable content found in MCP resource ${uri}.`,
    )
  },
}

/** Construct an MCP resource message with explicit debug reporting. */
export function createMcpResourceMessages(
  input: McpResourceInput,
  dependencies: McpResourceMessageDependencies,
): UserMessage[] {
  const projection = projectMcpResource(input)
  if (projection.shouldReportNoDisplayableContent) {
    dependencies.reportNoDisplayableContent(input.server, input.uri)
  }

  return wrapMessagesInSystemReminder([
    createUserMessage({
      content: projection.content as string | ContentBlockParam[],
      isMeta: true,
    }),
  ])
}

/** Bind the established MCP debug logger for attachment normalization. */
export function getMcpResourceMessages(
  input: McpResourceInput,
): UserMessage[] {
  return createMcpResourceMessages(input, mcpResourceMessageDependencies)
}
