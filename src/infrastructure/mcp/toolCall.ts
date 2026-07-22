import type { Client } from '@modelcontextprotocol/sdk/client/index.js'
import {
  type CallToolResult,
  CallToolResultSchema,
} from '@modelcontextprotocol/sdk/types.js'

export type McpSdkToolProgress = {
  progress: number
  total?: number
  message?: string
}

export type InvokeMcpToolOptions = {
  client: Client
  toolName: string
  args: Record<string, unknown>
  meta?: Record<string, unknown>
  signal: AbortSignal
  timeoutMs: number
  onProgress?: (progress: McpSdkToolProgress) => void
  createTimeoutError: (toolName: string, timeoutMs: number) => Error
}

/** Invoke the SDK tool request with the established timeout race and progress port. */
export async function invokeMcpTool(
  options: InvokeMcpToolOptions,
): Promise<CallToolResult> {
  let timeoutId: ReturnType<typeof setTimeout> | undefined

  const timeoutPromise = new Promise<never>((_, reject) => {
    timeoutId = setTimeout(() => {
      reject(options.createTimeoutError(options.toolName, options.timeoutMs))
    }, options.timeoutMs)
  })

  const result = await Promise.race([
    options.client.callTool(
      {
        name: options.toolName,
        arguments: options.args,
        _meta: options.meta,
      },
      CallToolResultSchema,
      {
        signal: options.signal,
        timeout: options.timeoutMs,
        onprogress: options.onProgress,
      },
    ),
    timeoutPromise,
  ]).finally(() => {
    if (timeoutId) {
      clearTimeout(timeoutId)
    }
  })

  return result as CallToolResult
}
