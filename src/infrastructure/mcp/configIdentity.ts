import {
  areMcpConnectionConfigsEqual,
  getMcpConnectionCacheKey,
  getMcpServerSignature as computeMcpServerSignature,
} from '../../domain/mcp/configIdentity.js'
import type {
  McpServerConfig,
  ScopedMcpServerConfig,
} from '../../services/mcp/types.js'
import { jsonStringify } from '../../utils/slowOperations.js'

export function getMcpServerSignature(
  config: McpServerConfig,
): string | null {
  return computeMcpServerSignature(config, jsonStringify)
}

export function getServerCacheKey(
  name: string,
  config: ScopedMcpServerConfig,
): string {
  return getMcpConnectionCacheKey(name, config, jsonStringify)
}

export function areMcpConfigsEqual(
  left: ScopedMcpServerConfig,
  right: ScopedMcpServerConfig,
): boolean {
  return areMcpConnectionConfigsEqual(left, right, jsonStringify)
}
