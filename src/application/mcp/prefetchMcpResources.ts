export type McpPrefetchAttempt<Client, Tool, Command> = {
  client: Client
  tools: Tool[]
  commands: Command[]
}

export type McpPrefetchResult<Client, Tool, Command> = {
  clients: Client[]
  tools: Tool[]
  commands: Command[]
}

export type McpPrefetchLoadedSummary = {
  toolsCount: number
  commandsCount: number
  commandsMetadataLength: number
}

export type PrefetchMcpResourcesDependencies<
  Config,
  Client,
  Tool,
  Command extends {
    name: string
    description?: string
    argumentHint?: string
  },
> = {
  load: (
    configs: Record<string, Config>,
    onConnectionAttempt: (
      attempt: McpPrefetchAttempt<Client, Tool, Command>,
    ) => void,
  ) => Promise<void>
  recordLoaded: (summary: McpPrefetchLoadedSummary) => void
  formatError: (error: unknown) => string
  logError: (message: string) => void
}

const emptyPrefetchResult = <Client, Tool, Command>(): McpPrefetchResult<
  Client,
  Tool,
  Command
> => ({
  clients: [],
  tools: [],
  commands: [],
})

/** Aggregate per-server MCP loading into the prefetch result consumed by callers. */
export function prefetchMcpResources<
  Config,
  Client,
  Tool,
  Command extends {
    name: string
    description?: string
    argumentHint?: string
  },
>(
  configs: Record<string, Config>,
  dependencies: PrefetchMcpResourcesDependencies<
    Config,
    Client,
    Tool,
    Command
  >,
): Promise<McpPrefetchResult<Client, Tool, Command>> {
  return new Promise(resolve => {
    const pendingCount = Object.keys(configs).length

    if (pendingCount === 0) {
      void resolve(emptyPrefetchResult())
      return
    }

    let completedCount = 0
    const clients: Client[] = []
    const tools: Tool[] = []
    const commands: Command[] = []

    const onConnectionAttempt = ({
      client,
      tools: loadedTools,
      commands: loadedCommands,
    }: McpPrefetchAttempt<Client, Tool, Command>): void => {
      clients.push(client)
      tools.push(...loadedTools)
      commands.push(...loadedCommands)

      completedCount++
      if (completedCount >= pendingCount) {
        const commandsMetadataLength = commands.reduce((sum, command) => {
          return (
            sum +
            command.name.length +
            (command.description ?? '').length +
            (command.argumentHint ?? '').length
          )
        }, 0)

        dependencies.recordLoaded({
          toolsCount: tools.length,
          commandsCount: commands.length,
          commandsMetadataLength,
        })

        void resolve({
          clients,
          tools,
          commands,
        })
      }
    }

    dependencies.load(configs, onConnectionAttempt).catch(error => {
      dependencies.logError(
        `Failed to get MCP resources: ${dependencies.formatError(error)}`,
      )
      void resolve(emptyPrefetchResult())
    })
  })
}
