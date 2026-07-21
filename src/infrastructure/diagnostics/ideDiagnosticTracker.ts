import {
  DiagnosticTracker,
  type DiagnosticTrackingRuntime,
} from '../../application/diagnostics/diagnosticTracker.js'
import {
  stripDiagnosticUriPrefix,
  type DiagnosticFile,
} from '../../domain/diagnostics/model.js'
import { getConnectedIdeClient } from '../../domain/ide/mcpConnection.js'
import type { MCPServerConnection } from '../../services/mcp/types.js'
import { ClaudeError } from '../../utils/errors.js'
import {
  normalizePathForComparison,
  pathsEqual,
} from '../../utils/file.js'
import { logError } from '../../utils/log.js'
import { jsonParse } from '../../utils/slowOperations.js'
import { callIdeRpc } from '../ide/rpcClient.js'

class DiagnosticsTrackingError extends ClaudeError {}

export function parseDiagnosticResult(result: unknown): DiagnosticFile[] {
  if (Array.isArray(result)) {
    const textBlock = result.find(block => block.type === 'text')
    if (textBlock && 'text' in textBlock) {
      return jsonParse(textBlock.text)
    }
  }
  return []
}

export function normalizeDiagnosticFileUri(fileUri: string): string {
  return normalizePathForComparison(stripDiagnosticUriPrefix(fileUri))
}

const ideDiagnosticTrackingRuntime: DiagnosticTrackingRuntime<MCPServerConnection> = {
  isConnected: client => client.type === 'connected',
  async openFile(client, fileUri) {
    await callIdeRpc(
      'openFile',
      {
        filePath: fileUri,
        preview: false,
        startText: '',
        endText: '',
        selectToEndOfLine: false,
        makeFrontmost: false,
      },
      client,
    )
  },
  async getDiagnostics(client, filePath) {
    const result = await callIdeRpc(
      'getDiagnostics',
      filePath === undefined ? {} : { uri: `file://${filePath}` },
      client,
    )
    return parseDiagnosticResult(result)
  },
  normalizeFileUri: normalizeDiagnosticFileUri,
  pathsEqual,
  findConnectedIdeClient: getConnectedIdeClient,
  reportError: logError,
  reportPathMismatch(expected, actual) {
    logError(
      new DiagnosticsTrackingError(
        `Diagnostics file path mismatch: expected ${expected}, got ${actual})`,
      ),
    )
  },
  now: Date.now,
}

/** Concrete IDE/MCP diagnostic tracker with the established singleton facade. */
export class DiagnosticTrackingService extends DiagnosticTracker<MCPServerConnection> {
  private static instance: DiagnosticTrackingService | undefined

  constructor() {
    super(ideDiagnosticTrackingRuntime)
  }

  static getInstance(): DiagnosticTrackingService {
    if (!DiagnosticTrackingService.instance) {
      DiagnosticTrackingService.instance = new DiagnosticTrackingService()
    }
    return DiagnosticTrackingService.instance
  }
}

export const diagnosticTracker = DiagnosticTrackingService.getInstance()
