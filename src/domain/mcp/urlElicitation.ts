export type McpUrlElicitation = {
  mode: 'url'
  url: string
  elicitationId: string
  message: string
}

/** Retain valid URL elicitation entries from an MCP error payload. */
export function parseMcpUrlElicitations(
  errorData: unknown,
): McpUrlElicitation[] {
  const rawElicitations =
    errorData != null &&
    typeof errorData === 'object' &&
    'elicitations' in errorData &&
    Array.isArray(errorData.elicitations)
      ? errorData.elicitations
      : []

  return rawElicitations.filter(
    (elicitation): elicitation is McpUrlElicitation => {
      if (elicitation == null || typeof elicitation !== 'object') return false
      const value = elicitation as Record<string, unknown>
      return (
        value.mode === 'url' &&
        typeof value.url === 'string' &&
        typeof value.elicitationId === 'string' &&
        typeof value.message === 'string'
      )
    },
  )
}
