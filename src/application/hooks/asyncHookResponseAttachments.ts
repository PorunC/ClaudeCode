import type {
  HookEvent,
  SyncHookJSONOutput,
} from '../../entrypoints/agentSdkTypes.js'

export type AsyncHookResponse = {
  processId: string
  response: SyncHookJSONOutput
  hookName: string
  hookEvent: HookEvent | 'StatusLine' | 'FileSuggestion'
  toolName?: string
  pluginId?: string
  stdout: string
  stderr: string
  exitCode?: number
}

export type AsyncHookResponseAttachment = {
  type: 'async_hook_response'
  processId: string
  hookName: string
  hookEvent: HookEvent | 'StatusLine' | 'FileSuggestion'
  toolName?: string
  response: SyncHookJSONOutput
  stdout: string
  stderr: string
  exitCode?: number
}

export type AsyncHookResponseAttachmentDependencies = Readonly<{
  checkForAsyncHookResponses(): Promise<AsyncHookResponse[]>
  removeDeliveredAsyncHooks(processIds: string[]): void
  logDebug(message: string): void
  stringify(value: unknown): string
}>

/** Project completed hook responses and remove them after projection succeeds. */
export async function getAsyncHookResponseAttachments(
  dependencies: AsyncHookResponseAttachmentDependencies,
): Promise<AsyncHookResponseAttachment[]> {
  const responses = await dependencies.checkForAsyncHookResponses()
  if (responses.length === 0) return []

  dependencies.logDebug(
    `Hooks: getAsyncHookResponseAttachments found ${responses.length} responses`,
  )

  const attachments = responses.map(
    ({
      processId,
      response,
      hookName,
      hookEvent,
      toolName,
      stdout,
      stderr,
      exitCode,
    }) => {
      dependencies.logDebug(
        `Hooks: Creating attachment for ${processId} (${hookName}): ${dependencies.stringify(response)}`,
      )
      return {
        type: 'async_hook_response' as const,
        processId,
        hookName,
        hookEvent,
        toolName,
        response,
        stdout,
        stderr,
        exitCode,
      }
    },
  )

  const processIds = responses.map(response => response.processId)
  dependencies.removeDeliveredAsyncHooks(processIds)
  dependencies.logDebug(
    `Hooks: Removed ${processIds.length} delivered hooks from registry`,
  )
  dependencies.logDebug(
    `Hooks: getAsyncHookResponseAttachments found ${attachments.length} attachments`,
  )

  return attachments
}
