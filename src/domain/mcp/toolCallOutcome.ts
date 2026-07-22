export type McpToolCallFailureProjection = {
  message: string
  mcpMeta?: {
    _meta: Record<string, unknown>
  }
}

/** Project an MCP protocol error result without depending on the SDK schema. */
export function projectMcpToolCallFailure(
  result: object,
): McpToolCallFailureProjection | undefined {
  if (!('isError' in result) || !result.isError) return undefined

  let message = 'Unknown error'
  if (
    'content' in result &&
    Array.isArray(result.content) &&
    result.content.length > 0
  ) {
    const firstContent = result.content[0]
    if (
      firstContent &&
      typeof firstContent === 'object' &&
      'text' in firstContent
    ) {
      message = (firstContent as { text: string }).text
    }
  } else if ('error' in result) {
    message = String(result.error)
  }

  const mcpMeta =
    '_meta' in result && result._meta
      ? { _meta: result._meta as Record<string, unknown> }
      : undefined

  return { message, mcpMeta }
}

/** Format the established compact duration used in MCP tool logs. */
export function formatMcpToolCallDuration(elapsedMs: number): string {
  return elapsedMs < 1_000
    ? `${elapsedMs}ms`
    : elapsedMs < 60_000
      ? `${Math.floor(elapsedMs / 1_000)}s`
      : `${Math.floor(elapsedMs / 60_000)}m ${Math.floor((elapsedMs % 60_000) / 1_000)}s`
}

/** Classify an HTTP 401 or an injected SDK unauthorized error. */
export function isMcpToolAuthenticationFailure(
  error: Error,
  isUnauthorizedError: (error: Error) => boolean,
): boolean {
  const errorCode =
    'code' in error
      ? (error as Error & { code?: number }).code
      : undefined
  return errorCode === 401 || isUnauthorizedError(error)
}

/** Detect the SDK's derived connection-closed error for HTTP sessions. */
export function isMcpHttpConnectionClosedError(
  error: Error,
  transportType?: string,
): boolean {
  return (
    'code' in error &&
    (error as Error & { code?: number }).code === -32000 &&
    error.message.includes('Connection closed') &&
    (transportType === 'http' || transportType === 'claudeai-proxy')
  )
}

export function isMcpToolAbortError(error: unknown): boolean {
  return error instanceof Error && error.name === 'AbortError'
}
