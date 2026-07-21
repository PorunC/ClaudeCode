import type { IdeMcpConnection } from '../../domain/ide/mcpConnection.js'
import type { IdeExtensionInstallationStatus } from '../ide/initializeIdeIntegration.js'

export type IDEStatusClient = IdeMcpConnection &
  Readonly<{
    serverInfo?: Readonly<{ version?: string }>
  }>

export type IDEStatusSnapshot = Readonly<{
  ideClient: IDEStatusClient | undefined
  ideClientName: string | null
  ideInstallationStatus: IdeExtensionInstallationStatus | null
}>

export type LoadIDEStatus = (
  clients: readonly IDEStatusClient[],
  ideInstallationStatus: IdeExtensionInstallationStatus | null,
) => IDEStatusSnapshot

export type IDEStatusDependencies = Readonly<{
  getIdeClientName(ideClient?: IdeMcpConnection): string | null
}>

/** Prepare IDE status facts while keeping terminal fallback reads injected. */
export function createLoadIDEStatusUseCase(
  dependencies: IDEStatusDependencies,
): LoadIDEStatus {
  return function loadIDEStatus(clients, ideInstallationStatus) {
    const ideClient = clients.find(client => client.name === 'ide')
    const ideClientName =
      ideInstallationStatus === null && ideClient
        ? dependencies.getIdeClientName(ideClient)
        : null

    return { ideClient, ideClientName, ideInstallationStatus }
  }
}
