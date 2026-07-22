import {
  StdioClientTransport,
  type StdioServerParameters,
} from '@modelcontextprotocol/sdk/client/stdio.js'
import { subprocessEnv } from '../../utils/subprocessEnv.js'

/** The process-backed MCP transport exposed to the connection orchestrator. */
export type McpStdioTransport = StdioClientTransport

export type CreateMcpStdioTransportOptions = {
  command: string
  args: string[]
  env?: Record<string, string>
  /** Override the runtime shell prefix, primarily for deterministic composition tests. */
  shellPrefix?: string
  /** Override the inherited environment when composing a child process. */
  inheritedEnv?: NodeJS.ProcessEnv
}

/** Build the exact process parameters used by an MCP stdio server. */
export function buildMcpStdioServerParameters(
  options: CreateMcpStdioTransportOptions,
): StdioServerParameters {
  const shellPrefix =
    options.shellPrefix ?? process.env.CLAUDE_CODE_SHELL_PREFIX
  const command = shellPrefix || options.command
  const args = shellPrefix
    ? [[options.command, ...options.args].join(' ')]
    : options.args

  return {
    command,
    args,
    env: {
      ...(options.inheritedEnv ?? subprocessEnv()),
      ...options.env,
    } as Record<string, string>,
    stderr: 'pipe',
  }
}

/** Create the SDK process transport without exposing its constructor to callers. */
export function createMcpStdioTransport(
  options: CreateMcpStdioTransportOptions,
): McpStdioTransport {
  return new StdioClientTransport(buildMcpStdioServerParameters(options))
}
