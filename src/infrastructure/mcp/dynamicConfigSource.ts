import { resolve } from 'path'
import type { DynamicMcpConfigDependencies } from '../../application/mcp/loadDynamicConfig.js'
import {
  filterMcpServersByPolicy,
  parseMcpConfig,
  parseMcpConfigFromFilePath,
} from '../../services/mcp/config.js'
import type {
  McpServerConfig,
  ScopedMcpServerConfig,
} from '../../services/mcp/types.js'
import { safeParseJSON } from '../../utils/json.js'
import type { ValidationError } from '../../utils/settings/validation.js'

type SourceDependencies = Omit<
  DynamicMcpConfigDependencies<
    McpServerConfig,
    ScopedMcpServerConfig & { scope: 'dynamic' },
    ValidationError
  >,
  'findReservedNameError'
>

export const dynamicMcpConfigSource: SourceDependencies = {
  tryParseJson: safeParseJSON,
  parseConfigObject: value => {
    const result = parseMcpConfig({
      configObject: value,
      filePath: 'command line',
      expandVars: true,
      scope: 'dynamic',
    })
    return {
      configs: result.config?.mcpServers ?? null,
      errors: result.errors,
    }
  },
  parseConfigFile: path => {
    const result = parseMcpConfigFromFilePath({
      filePath: resolve(path),
      expandVars: true,
      scope: 'dynamic',
    })
    return {
      configs: result.config?.mcpServers ?? null,
      errors: result.errors,
    }
  },
  filterByPolicy: filterMcpServersByPolicy,
}
