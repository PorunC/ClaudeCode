import {
  getConnectedIdeClient,
  type IdeMcpConnection,
} from '../../domain/ide/mcpConnection.js'

export type IdeMcpConnectionQueryDependencies = Readonly<{
  isSupportedTerminal(): boolean
  getTerminalName(): string | null
  formatIdeDisplayName(terminal: string | null): string
}>

export type IdeMcpConnectionQueries = Readonly<{
  getConnectedIdeName(
    mcpClients: readonly IdeMcpConnection[],
  ): string | null
  getIdeClientName(ideClient?: IdeMcpConnection): string | null
}>

export function createIdeMcpConnectionQueries(
  dependencies: IdeMcpConnectionQueryDependencies,
): IdeMcpConnectionQueries {
  function getIdeClientName(
    ideClient?: IdeMcpConnection,
  ): string | null {
    const config = ideClient?.config
    if (config?.type === 'sse-ide' || config?.type === 'ws-ide') {
      return config.ideName as string
    }
    return dependencies.isSupportedTerminal()
      ? dependencies.formatIdeDisplayName(dependencies.getTerminalName())
      : null
  }

  function getConnectedIdeName(
    mcpClients: readonly IdeMcpConnection[],
  ): string | null {
    return getIdeClientName(getConnectedIdeClient(mcpClients))
  }

  return { getConnectedIdeName, getIdeClientName }
}

export type CloseOpenDiffsDependencies<Client> = Readonly<{
  closeAllDiffTabs(client: Client): Promise<unknown>
}>

export type CloseOpenDiffs<Client> = (client: Client) => Promise<void>

export function createCloseOpenDiffsUseCase<Client>(
  dependencies: CloseOpenDiffsDependencies<Client>,
): CloseOpenDiffs<Client> {
  return async function closeOpenDiffs(client) {
    try {
      await dependencies.closeAllDiffTabs(client)
    } catch {
      // Closing stale IDE UI is best effort.
    }
  }
}
