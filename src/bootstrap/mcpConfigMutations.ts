import { feature } from 'bun:bundle'
import memoize from 'lodash-es/memoize.js'
import { join } from 'path'
import {
  addMcpConfig as addServerConfig,
  removeMcpConfig as removeServerConfig,
  type ManageServerConfigDependencies,
  type McpConfigValidationResult,
} from '../application/mcp/manageServerConfig.js'
import {
  getEnterpriseMcpFilePath,
  getProjectMcpConfigsFromCwd,
} from './mcpConfigScopes.js'
import {
  isMcpServerAllowedByPolicy,
  isMcpServerDenied,
} from './mcpServerPolicy.js'
import { parseMcpConfigFromFilePath } from '../infrastructure/mcp/configParser.js'
import { writeMcpJsonFile } from '../infrastructure/mcp/projectConfigWriter.js'
import { isClaudeInChromeMCPServer } from '../utils/claudeInChrome/common.js'
import { McpServerConfigSchema } from '../services/mcp/types.js'
import {
  getCurrentProjectConfig,
  getGlobalConfig,
  saveCurrentProjectConfig,
  saveGlobalConfig,
} from '../utils/config.js'
import { getCwd } from '../utils/cwd.js'

function isReservedMcpServerName(name: string): boolean | Promise<boolean> {
  if (isClaudeInChromeMCPServer(name)) return true
  if (!feature('CHICAGO_MCP')) return false

  return import('../utils/computerUse/common.js').then(
    ({ isComputerUseMCPServer }) => isComputerUseMCPServer(name),
  )
}

function validateMcpServerConfig(config: unknown): McpConfigValidationResult {
  const result = McpServerConfigSchema().safeParse(config)
  if (result.success) return result
  return {
    success: false,
    issues: result.error.issues.map(issue => ({
      path: issue.path,
      message: issue.message,
    })),
  }
}

export const doesEnterpriseMcpConfigExist = memoize((): boolean => {
  const { config } = parseMcpConfigFromFilePath({
    filePath: getEnterpriseMcpFilePath(),
    expandVars: true,
    scope: 'enterprise',
  })
  return config !== null
})

const dependencies: ManageServerConfigDependencies = {
  isReservedName: isReservedMcpServerName,
  doesEnterpriseConfigExist: doesEnterpriseMcpConfigExist,
  validateConfig: validateMcpServerConfig,
  isServerDenied: isMcpServerDenied,
  isServerAllowed: isMcpServerAllowedByPolicy,
  readProjectConfig: getProjectMcpConfigsFromCwd,
  readGlobalConfig: () => ({ mcpServers: getGlobalConfig().mcpServers }),
  readLocalConfig: () => ({ mcpServers: getCurrentProjectConfig().mcpServers }),
  writeProjectConfig: config =>
    writeMcpJsonFile(config, join(getCwd(), '.mcp.json')),
  saveGlobalConfig: updater =>
    saveGlobalConfig(current => {
      const next = updater({ mcpServers: current.mcpServers })
      return { ...current, mcpServers: next.mcpServers }
    }),
  saveLocalConfig: updater =>
    saveCurrentProjectConfig(current => {
      const next = updater({ mcpServers: current.mcpServers })
      return { ...current, mcpServers: next.mcpServers }
    }),
}

export function addMcpConfig(
  name: string,
  config: unknown,
  scope: Parameters<typeof addServerConfig>[2],
): Promise<void> {
  return addServerConfig(name, config, scope, dependencies)
}

export function removeMcpConfig(
  name: string,
  scope: Parameters<typeof removeServerConfig>[1],
): Promise<void> {
  return removeServerConfig(name, scope, dependencies)
}
