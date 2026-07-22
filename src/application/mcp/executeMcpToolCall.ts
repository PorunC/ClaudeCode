import {
  formatMcpToolCallDuration,
  isMcpHttpConnectionClosedError,
  isMcpToolAbortError,
  isMcpToolAuthenticationFailure,
  projectMcpToolCallFailure,
  type McpToolCallFailureProjection,
} from '../../domain/mcp/toolCallOutcome.js'

export type McpToolCallProtocolResult = object & {
  _meta?: unknown
  structuredContent?: unknown
}

export type ExecutedMcpToolCall<Content> = {
  content: Content | undefined
  _meta?: Record<string, unknown>
  structuredContent?: Record<string, unknown>
}

export type ExecuteMcpToolCallOptions<
  Result extends McpToolCallProtocolResult,
  Content,
  ProgressTimer,
  CodeIndexingTool,
> = {
  toolName: string
  transportType?: string
  now: () => number
  scheduleProgressLog: (
    logProgress: () => void,
    intervalMs: number,
  ) => ProgressTimer
  clearProgressLog: (timer: ProgressTimer) => void
  getTimeoutMs: () => number
  invokeTool: (timeoutMs: number) => Promise<Result>
  logDebug: (message: string) => void
  logError: (message: string) => void
  createToolCallError: (failure: McpToolCallFailureProjection) => Error
  getCodeIndexingTool: () => CodeIndexingTool | undefined
  recordCodeIndexingSuccess: (tool: CodeIndexingTool) => void
  processResult: (result: Result) => Promise<Content>
  isUnauthorizedError: (error: Error) => boolean
  recordAuthenticationFailure: () => void
  createAuthenticationError: () => Error
  isSessionExpiredError: (error: Error) => boolean
  recordSessionExpired: () => void
  clearServerCache: () => Promise<void>
  createSessionExpiredError: () => Error
}

const PROGRESS_LOG_INTERVAL_MS = 30_000

/** Coordinate one MCP tool call without depending on SDK or runtime adapters. */
export async function executeMcpToolCall<
  Result extends McpToolCallProtocolResult,
  Content,
  ProgressTimer,
  CodeIndexingTool,
>(
  options: ExecuteMcpToolCallOptions<
    Result,
    Content,
    ProgressTimer,
    CodeIndexingTool
  >,
): Promise<ExecutedMcpToolCall<Content>> {
  const toolStartTime = options.now()
  let progressTimer: ProgressTimer | undefined

  try {
    options.logDebug(`Calling MCP tool: ${options.toolName}`)

    progressTimer = options.scheduleProgressLog(() => {
      const elapsed = options.now() - toolStartTime
      const elapsedSeconds = Math.floor(elapsed / 1_000)
      options.logDebug(
        `Tool '${options.toolName}' still running (${elapsedSeconds}s elapsed)`,
      )
    }, PROGRESS_LOG_INTERVAL_MS)

    const timeoutMs = options.getTimeoutMs()
    const result = await options.invokeTool(timeoutMs)
    const toolFailure = projectMcpToolCallFailure(result)

    if (toolFailure) {
      options.logError(toolFailure.message)
      throw options.createToolCallError(toolFailure)
    }

    const elapsed = options.now() - toolStartTime
    const duration = formatMcpToolCallDuration(elapsed)
    options.logDebug(
      `Tool '${options.toolName}' completed successfully in ${duration}`,
    )

    const codeIndexingTool = options.getCodeIndexingTool()
    if (codeIndexingTool) {
      options.recordCodeIndexingSuccess(codeIndexingTool)
    }

    const content = await options.processResult(result)
    return {
      content,
      _meta: result._meta as Record<string, unknown> | undefined,
      structuredContent: result.structuredContent as
        | Record<string, unknown>
        | undefined,
    }
  } catch (error) {
    if (progressTimer !== undefined) {
      options.clearProgressLog(progressTimer)
    }

    const elapsed = options.now() - toolStartTime

    if (error instanceof Error && !isMcpToolAbortError(error)) {
      options.logDebug(
        `Tool '${options.toolName}' failed after ${Math.floor(elapsed / 1_000)}s: ${error.message}`,
      )
    }

    if (error instanceof Error) {
      if (
        isMcpToolAuthenticationFailure(error, options.isUnauthorizedError)
      ) {
        options.logDebug(
          'Tool call returned 401 Unauthorized - token may have expired',
        )
        options.recordAuthenticationFailure()
        throw options.createAuthenticationError()
      }

      const isSessionExpired = options.isSessionExpiredError(error)
      const isConnectionClosedOnHttp = isMcpHttpConnectionClosedError(
        error,
        options.transportType,
      )
      if (isSessionExpired || isConnectionClosedOnHttp) {
        options.logDebug(
          `MCP session expired during tool call (${isSessionExpired ? '404/-32001' : 'connection closed'}), clearing connection cache for re-initialization`,
        )
        options.recordSessionExpired()
        await options.clearServerCache()
        throw options.createSessionExpiredError()
      }
    }

    if (!isMcpToolAbortError(error)) {
      throw error
    }
    return { content: undefined }
  } finally {
    if (progressTimer !== undefined) {
      options.clearProgressLog(progressTimer)
    }
  }
}
