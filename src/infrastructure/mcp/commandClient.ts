import {
  ListPromptsResultSchema,
  type ListPromptsResult,
} from '@modelcontextprotocol/sdk/types.js'
import zipObject from 'lodash-es/zipObject.js'
import type { Command } from '../../types/command.js'
import type {
  ConnectedMCPServer,
  MCPServerConnection,
} from '../../services/mcp/types.js'
import { errorMessage } from '../../utils/errors.js'
import { logMCPError } from '../../utils/log.js'
import { memoizeWithLRU } from '../../utils/memoize.js'
import { recursivelySanitizeUnicode } from '../../utils/sanitization.js'
import { transformResultContent } from './resultProcessing.js'

export type McpCommandFetcher = {
  (client: MCPServerConnection): Promise<Command[]>
  cache: {
    clear: () => void
    size: () => number
    delete: (key: string) => boolean
    get: (key: string) => Promise<Command[]> | undefined
    has: (key: string) => boolean
  }
}

export type McpCommandFetcherDependencies = {
  maxCacheSize: number
  ensureConnectedClient: (
    client: ConnectedMCPServer,
  ) => Promise<ConnectedMCPServer>
  normalizeServerName: (name: string) => string
}

/**
 * Compose the cached MCP prompts/list adapter. Reconnection and command-name
 * policy are supplied by composition; SDK access and prompt projection stay
 * behind this Infrastructure boundary.
 */
export function createMcpCommandFetcher(
  dependencies: McpCommandFetcherDependencies,
): McpCommandFetcher {
  return memoizeWithLRU(
    async (client: MCPServerConnection): Promise<Command[]> => {
      if (client.type !== 'connected') return []

      try {
        if (!client.capabilities?.prompts) {
          return []
        }

        const result = (await client.client.request(
          { method: 'prompts/list' },
          ListPromptsResultSchema,
        )) as ListPromptsResult

        if (!result.prompts) return []

        const promptsToProcess = recursivelySanitizeUnicode(result.prompts)

        return promptsToProcess.map(prompt => {
          const argNames = Object.values(prompt.arguments ?? {}).map(
            argument => argument.name,
          )
          return {
            type: 'prompt' as const,
            name:
              'mcp__' +
              dependencies.normalizeServerName(client.name) +
              '__' +
              prompt.name,
            description: prompt.description ?? '',
            hasUserSpecifiedDescription: !!prompt.description,
            contentLength: 0,
            isEnabled: () => true,
            isHidden: false,
            isMcp: true,
            progressMessage: 'running',
            userFacingName() {
              // Use the programmatic prompt name so slash-command parsing stays valid.
              return `${client.name}:${prompt.name} (MCP)`
            },
            argNames,
            source: 'mcp' as const,
            async getPromptForCommand(args: string) {
              const argsArray = args.split(' ')
              try {
                const connectedClient =
                  await dependencies.ensureConnectedClient(client)
                const promptResult = await connectedClient.client.getPrompt({
                  name: prompt.name,
                  arguments: zipObject(argNames, argsArray),
                })
                const transformed = await Promise.all(
                  promptResult.messages.map(message =>
                    transformResultContent(
                      message.content,
                      connectedClient.name,
                    ),
                  ),
                )
                return transformed.flat()
              } catch (error) {
                logMCPError(
                  client.name,
                  `Error running command '${prompt.name}': ${errorMessage(error)}`,
                )
                throw error
              }
            },
          }
        })
      } catch (error) {
        logMCPError(
          client.name,
          `Failed to fetch commands: ${errorMessage(error)}`,
        )
        return []
      }
    },
    (client: MCPServerConnection) => client.name,
    dependencies.maxCacheSize,
  )
}
