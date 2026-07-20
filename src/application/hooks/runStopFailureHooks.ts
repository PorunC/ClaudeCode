import { extractTextContent } from '../../domain/conversation/messageText.js'

export type StopFailureHookInput = {
  hook_event_name: 'StopFailure'
  error: string
  error_details?: string
  last_assistant_message?: string
}

export type StopFailureHookDependencies<
  BaseInput extends object,
  Message,
  Context,
  State,
> = Readonly<{
  getAppStateReader(context?: Context): (() => State) | undefined
  getSessionId(): string
  hasHookForEvent(
    event: 'StopFailure',
    appState: State | undefined,
    sessionId: string,
  ): boolean
  getMessageContent(
    message: Message,
  ): readonly { readonly type: string }[]
  getError(message: Message): string | null | undefined
  getErrorDetails(message: Message): string | undefined
  createBaseHookInput(context?: Context): BaseInput
  executeHooks(input: {
    getAppState?: () => State
    hookInput: BaseInput & StopFailureHookInput
    timeoutMs: number
    matchQuery: string
  }): Promise<unknown>
  defaultTimeoutMs: number
}>

/** Create the gated StopFailure Hook use case from explicit runtime ports. */
export function createStopFailureHookUseCase<
  BaseInput extends object,
  Message,
  Context,
  State,
>(
  dependencies: StopFailureHookDependencies<
    BaseInput,
    Message,
    Context,
    State
  >,
) {
  return async function executeStopFailureHooks(
    lastMessage: Message,
    toolUseContext?: Context,
    timeoutMs: number = dependencies.defaultTimeoutMs,
  ): Promise<void> {
    const getAppState = dependencies.getAppStateReader(toolUseContext)
    const appState = getAppState?.()
    const sessionId = dependencies.getSessionId()
    if (!dependencies.hasHookForEvent('StopFailure', appState, sessionId)) {
      return
    }

    const lastAssistantText =
      extractTextContent(dependencies.getMessageContent(lastMessage), '\n').trim() ||
      undefined
    const error = dependencies.getError(lastMessage) ?? 'unknown'
    const hookInput: BaseInput & StopFailureHookInput = {
      ...dependencies.createBaseHookInput(toolUseContext),
      hook_event_name: 'StopFailure',
      error,
      error_details: dependencies.getErrorDetails(lastMessage),
      last_assistant_message: lastAssistantText,
    }

    await dependencies.executeHooks({
      getAppState,
      hookInput,
      timeoutMs,
      matchQuery: error,
    })
  }
}
