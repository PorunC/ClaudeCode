import {
  getEnterpriseMcpFilePath as readEnterpriseMcpFilePath,
  getMcpConfigsByScope as readMcpConfigsByScope,
  getProjectMcpConfigsFromCwd as readProjectMcpConfigsFromCwd,
} from '../infrastructure/mcp/configScopes.js'

export const getEnterpriseMcpFilePath = readEnterpriseMcpFilePath
export const getProjectMcpConfigsFromCwd = readProjectMcpConfigsFromCwd
export const getMcpConfigsByScope = readMcpConfigsByScope
