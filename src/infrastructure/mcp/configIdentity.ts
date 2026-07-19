import { getMcpServerSignature as computeMcpServerSignature } from '../../domain/mcp/configIdentity.js'
import type { McpServerConfig } from '../../services/mcp/types.js'
import { jsonStringify } from '../../utils/slowOperations.js'

export function getMcpServerSignature(
  config: McpServerConfig,
): string | null {
  return computeMcpServerSignature(config, jsonStringify)
}
