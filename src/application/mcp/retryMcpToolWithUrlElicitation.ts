import {
  parseMcpUrlElicitations,
  type McpUrlElicitation,
} from '../../domain/mcp/urlElicitation.js'

export type McpElicitationResponse = {
  action: string
}

export type RetryMcpToolWithUrlElicitationOptions<
  Result,
  Response extends McpElicitationResponse,
  Signal,
> = {
  toolName: string
  signal: Signal
  callTool: () => Promise<Result>
  isUrlElicitationError: (error: unknown) => boolean
  getErrorData: (error: unknown) => unknown
  getServerName: () => string
  runElicitationHooks?: (
    serverName: string,
    elicitation: McpUrlElicitation,
    signal: Signal,
  ) => Promise<Response | undefined>
  requestElicitation: (
    serverName: string,
    elicitation: McpUrlElicitation,
    signal: Signal,
  ) => Promise<Response>
  runElicitationResultHooks?: (
    serverName: string,
    result: Response,
    signal: Signal,
    mode: 'url',
    elicitationId: string,
  ) => Promise<Response>
  formatValue: (value: unknown) => string
  logDebug: (serverName: string, message: string) => void
  createStoppedResult: (message: string) => Result
}

const MAX_URL_ELICITATION_RETRIES = 3

/** Retry a tool call after coordinating URL elicitation responses. */
export async function retryMcpToolWithUrlElicitation<
  Result,
  Response extends McpElicitationResponse,
  Signal,
>(
  options: RetryMcpToolWithUrlElicitationOptions<Result, Response, Signal>,
): Promise<Result> {
  for (let attempt = 0; ; attempt++) {
    try {
      return await options.callTool()
    } catch (error) {
      if (!options.isUrlElicitationError(error)) {
        throw error
      }

      if (attempt >= MAX_URL_ELICITATION_RETRIES) {
        throw error
      }

      const elicitations = parseMcpUrlElicitations(
        options.getErrorData(error),
      )
      const serverName = options.getServerName()

      if (elicitations.length === 0) {
        options.logDebug(
          serverName,
          `Tool '${options.toolName}' returned -32042 but no valid elicitations in error data`,
        )
        throw error
      }

      options.logDebug(
        serverName,
        `Tool '${options.toolName}' requires URL elicitation (error -32042, attempt ${attempt + 1}), processing ${elicitations.length} elicitation(s)`,
      )

      for (const elicitation of elicitations) {
        const { elicitationId } = elicitation
        const hookResponse = await options.runElicitationHooks?.(
          serverName,
          elicitation,
          options.signal,
        )

        if (hookResponse) {
          options.logDebug(
            serverName,
            `URL elicitation ${elicitationId} resolved by hook: ${options.formatValue(hookResponse)}`,
          )
          if (hookResponse.action !== 'accept') {
            const action =
              hookResponse.action === 'decline'
                ? 'declined'
                : `${hookResponse.action}ed`
            return options.createStoppedResult(
              `URL elicitation was ${action} by a hook. The tool "${options.toolName}" could not complete because it requires the user to open a URL.`,
            )
          }
          continue
        }

        const userResult = await options.requestElicitation(
          serverName,
          elicitation,
          options.signal,
        )
        const finalResult = options.runElicitationResultHooks
          ? await options.runElicitationResultHooks(
              serverName,
              userResult,
              options.signal,
              'url',
              elicitationId,
            )
          : userResult

        if (finalResult.action !== 'accept') {
          options.logDebug(
            serverName,
            `User ${finalResult.action === 'decline' ? 'declined' : `${finalResult.action}ed`} URL elicitation ${elicitationId}`,
          )
          const action =
            finalResult.action === 'decline'
              ? 'declined'
              : `${finalResult.action}ed`
          return options.createStoppedResult(
            `URL elicitation was ${action} by the user. The tool "${options.toolName}" could not complete because it requires the user to open a URL.`,
          )
        }

        options.logDebug(
          serverName,
          `Elicitation ${elicitationId} completed, retrying tool call`,
        )
      }
    }
  }
}
