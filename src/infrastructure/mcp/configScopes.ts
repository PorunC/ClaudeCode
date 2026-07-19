import { dirname, join, parse } from 'path'
import {
  parseMcpConfig,
  parseMcpConfigFromFilePath,
} from './configParser.js'
import type {
  ConfigScope,
  McpServerConfig,
  ScopedMcpServerConfig,
} from '../../services/mcp/types.js'
import {
  getCurrentProjectConfig,
  getGlobalConfig,
} from '../../utils/config.js'
import { getCwd } from '../../utils/cwd.js'
import { logForDebugging } from '../../utils/debug.js'
import { isSettingSourceEnabled } from '../../utils/settings/constants.js'
import { getManagedFilePath } from '../../utils/settings/managedPath.js'
import type { ValidationError } from '../../utils/settings/validation.js'
import { jsonStringify } from '../../utils/slowOperations.js'

export function getEnterpriseMcpFilePath(): string {
  return join(getManagedFilePath(), 'managed-mcp.json')
}

function addScopeToServers(
  servers: Record<string, McpServerConfig> | undefined,
  scope: ConfigScope,
): Record<string, ScopedMcpServerConfig> {
  if (!servers) return {}

  const scopedServers: Record<string, ScopedMcpServerConfig> = {}
  for (const [name, config] of Object.entries(servers)) {
    scopedServers[name] = { ...config, scope }
  }
  return scopedServers
}

function nonMissingErrors(
  errors: ValidationError[],
): ValidationError[] {
  return errors.filter(
    error => !error.message.startsWith('MCP config file not found'),
  )
}

function logConfigErrors(path: string, errors: ValidationError[]): void {
  logForDebugging(
    `MCP config errors for ${path}: ${jsonStringify(errors.map(error => error.message))}`,
    { level: 'error' },
  )
}

/** Read the project-local .mcp.json without traversing parent directories. */
export function getProjectMcpConfigsFromCwd(): {
  servers: Record<string, ScopedMcpServerConfig>
  errors: ValidationError[]
} {
  if (!isSettingSourceEnabled('projectSettings')) {
    return { servers: {}, errors: [] }
  }

  const mcpJsonPath = join(getCwd(), '.mcp.json')
  const { config, errors } = parseMcpConfigFromFilePath({
    filePath: mcpJsonPath,
    expandVars: true,
    scope: 'project',
  })

  if (!config) {
    const relevantErrors = nonMissingErrors(errors)
    if (relevantErrors.length > 0) {
      logConfigErrors(mcpJsonPath, relevantErrors)
      return { servers: {}, errors: relevantErrors }
    }
    return { servers: {}, errors: [] }
  }

  return {
    servers: addScopeToServers(config.mcpServers, 'project'),
    errors: errors || [],
  }
}

/** Read and merge MCP configuration from one persisted scope. */
export function getMcpConfigsByScope(
  scope: 'project' | 'user' | 'local' | 'enterprise',
): {
  servers: Record<string, ScopedMcpServerConfig>
  errors: ValidationError[]
} {
  const sourceMap: Record<
    string,
    'projectSettings' | 'userSettings' | 'localSettings'
  > = {
    project: 'projectSettings',
    user: 'userSettings',
    local: 'localSettings',
  }

  if (scope in sourceMap && !isSettingSourceEnabled(sourceMap[scope]!)) {
    return { servers: {}, errors: [] }
  }

  switch (scope) {
    case 'project': {
      const allServers: Record<string, ScopedMcpServerConfig> = {}
      const allErrors: ValidationError[] = []
      const dirs: string[] = []
      let currentDir = getCwd()

      while (currentDir !== parse(currentDir).root) {
        dirs.push(currentDir)
        currentDir = dirname(currentDir)
      }

      for (const dir of dirs.reverse()) {
        const mcpJsonPath = join(dir, '.mcp.json')
        const { config, errors } = parseMcpConfigFromFilePath({
          filePath: mcpJsonPath,
          expandVars: true,
          scope: 'project',
        })

        if (!config) {
          const relevantErrors = nonMissingErrors(errors)
          if (relevantErrors.length > 0) {
            logConfigErrors(mcpJsonPath, relevantErrors)
            allErrors.push(...relevantErrors)
          }
          continue
        }

        if (config.mcpServers) {
          Object.assign(
            allServers,
            addScopeToServers(config.mcpServers, scope),
          )
        }
        if (errors.length > 0) allErrors.push(...errors)
      }

      return { servers: allServers, errors: allErrors }
    }
    case 'user': {
      const mcpServers = getGlobalConfig().mcpServers
      if (!mcpServers) return { servers: {}, errors: [] }

      const { config, errors } = parseMcpConfig({
        configObject: { mcpServers },
        expandVars: true,
        scope: 'user',
      })
      return {
        servers: addScopeToServers(config?.mcpServers, scope),
        errors,
      }
    }
    case 'local': {
      const mcpServers = getCurrentProjectConfig().mcpServers
      if (!mcpServers) return { servers: {}, errors: [] }

      const { config, errors } = parseMcpConfig({
        configObject: { mcpServers },
        expandVars: true,
        scope: 'local',
      })
      return {
        servers: addScopeToServers(config?.mcpServers, scope),
        errors,
      }
    }
    case 'enterprise': {
      const enterpriseMcpPath = getEnterpriseMcpFilePath()
      const { config, errors } = parseMcpConfigFromFilePath({
        filePath: enterpriseMcpPath,
        expandVars: true,
        scope: 'enterprise',
      })

      if (!config) {
        const relevantErrors = nonMissingErrors(errors)
        if (relevantErrors.length > 0) {
          logForDebugging(
            `Enterprise MCP config errors for ${enterpriseMcpPath}: ${jsonStringify(relevantErrors.map(error => error.message))}`,
            { level: 'error' },
          )
          return { servers: {}, errors: relevantErrors }
        }
        return { servers: {}, errors: [] }
      }

      return {
        servers: addScopeToServers(config.mcpServers, scope),
        errors,
      }
    }
  }
}
