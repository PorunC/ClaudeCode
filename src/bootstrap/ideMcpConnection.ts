import {
  createCloseOpenDiffsUseCase,
  createIdeMcpConnectionQueries,
} from '../application/ide/ideMcpConnection.js'
import { toIDEDisplayName } from '../domain/ide/identity.js'
import {
  getConnectedIdeClient,
  hasAccessToIDEExtensionDiffFeature,
} from '../domain/ide/mcpConnection.js'
import {
  callIdeRpc,
  closeAllIdeDiffTabs,
} from '../infrastructure/ide/rpcClient.js'
import type { ConnectedMCPServer } from '../services/mcp/types.js'
import { envDynamic } from '../utils/envDynamic.js'
import { isSupportedTerminal } from './ideTerminal.js'

const queries = createIdeMcpConnectionQueries({
  isSupportedTerminal,
  getTerminalName: () => envDynamic.terminal,
  formatIdeDisplayName: toIDEDisplayName,
})

export const getConnectedIdeName = queries.getConnectedIdeName
export const getIdeClientName = queries.getIdeClientName
export const closeOpenDiffs =
  createCloseOpenDiffsUseCase<ConnectedMCPServer>({
    closeAllDiffTabs: closeAllIdeDiffTabs,
  })

export {
  callIdeRpc,
  getConnectedIdeClient,
  hasAccessToIDEExtensionDiffFeature,
}
