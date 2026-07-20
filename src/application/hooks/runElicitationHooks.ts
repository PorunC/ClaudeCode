import type { HookBlockingError } from '../../domain/hooks/hookOutputInterpretation.js'

export type ElicitationHookEventName = 'Elicitation' | 'ElicitationResult'
export type ElicitationAction = 'accept' | 'decline' | 'cancel'
export type ElicitationMode = 'form' | 'url'

export type ElicitationHookInput = {
  hook_event_name: 'Elicitation'
  mcp_server_name: string
  message: string
  mode?: ElicitationMode
  url?: string
  elicitation_id?: string
  requested_schema?: Record<string, unknown>
}

export type ElicitationResultHookInput = {
  hook_event_name: 'ElicitationResult'
  mcp_server_name: string
  elicitation_id?: string
  mode?: ElicitationMode
  action: ElicitationAction
  content?: Record<string, unknown>
}

export type ExecuteElicitationHooksInput = {
  serverName: string
  message: string
  requestedSchema?: Record<string, unknown>
  permissionMode?: string
  signal?: AbortSignal
  timeoutMs?: number
  mode?: ElicitationMode
  url?: string
  elicitationId?: string
}

export type ExecuteElicitationResultHooksInput = {
  serverName: string
  action: ElicitationAction
  content?: Record<string, unknown>
  permissionMode?: string
  signal?: AbortSignal
  timeoutMs?: number
  mode?: ElicitationMode
  elicitationId?: string
}

export type ElicitationHookResult<Response> = {
  elicitationResponse?: Response
  blockingError?: HookBlockingError
}

export type ElicitationResultHookResult<Response> = {
  elicitationResultResponse?: Response
  blockingError?: HookBlockingError
}

type ElicitationExecutionInput<BaseInput extends object> = {
  hookInput: BaseInput & (ElicitationHookInput | ElicitationResultHookInput)
  matchQuery: string
  signal?: AbortSignal
  timeoutMs: number
}

type ParsedElicitationHookResult<Response> = {
  response?: Response
  blockingError?: HookBlockingError
}

export type ElicitationHookDependencies<
  BaseInput extends object,
  ExecutionResult,
  Response,
> = Readonly<{
  createBaseHookInput(permissionMode?: string): BaseInput
  executeHooks(
    input: ElicitationExecutionInput<BaseInput>,
  ): Promise<ExecutionResult[]>
  parseHookOutput(
    result: ExecutionResult,
    expectedEventName: ElicitationHookEventName,
  ): ParsedElicitationHookResult<Response>
  defaultTimeoutMs: number
}>

/** Create the silent Elicitation Hook use cases from explicit runtime ports. */
export function createElicitationHookUseCases<
  BaseInput extends object,
  ExecutionResult,
  Response,
>(
  dependencies: ElicitationHookDependencies<
    BaseInput,
    ExecutionResult,
    Response
  >,
) {
  async function executeAndCollect(
    hookInput: BaseInput & (ElicitationHookInput | ElicitationResultHookInput),
    matchQuery: string,
    signal: AbortSignal | undefined,
    timeoutMs: number,
    expectedEventName: ElicitationHookEventName,
  ): Promise<ParsedElicitationHookResult<Response>> {
    const results = await dependencies.executeHooks({
      hookInput,
      matchQuery,
      signal,
      timeoutMs,
    })

    let response: Response | undefined
    let blockingError: HookBlockingError | undefined

    for (const result of results) {
      const parsed = dependencies.parseHookOutput(result, expectedEventName)
      if (parsed.blockingError) blockingError = parsed.blockingError
      if (parsed.response) response = parsed.response
    }

    return { response, blockingError }
  }

  async function executeElicitationHooks({
    serverName,
    message,
    requestedSchema,
    permissionMode,
    signal,
    timeoutMs = dependencies.defaultTimeoutMs,
    mode,
    url,
    elicitationId,
  }: ExecuteElicitationHooksInput): Promise<ElicitationHookResult<Response>> {
    const hookInput: BaseInput & ElicitationHookInput = {
      ...dependencies.createBaseHookInput(permissionMode),
      hook_event_name: 'Elicitation',
      mcp_server_name: serverName,
      message,
      mode,
      url,
      elicitation_id: elicitationId,
      requested_schema: requestedSchema,
    }
    const { response: elicitationResponse, blockingError } =
      await executeAndCollect(
        hookInput,
        serverName,
        signal,
        timeoutMs,
        'Elicitation',
      )
    return { elicitationResponse, blockingError }
  }

  async function executeElicitationResultHooks({
    serverName,
    action,
    content,
    permissionMode,
    signal,
    timeoutMs = dependencies.defaultTimeoutMs,
    mode,
    elicitationId,
  }: ExecuteElicitationResultHooksInput): Promise<
    ElicitationResultHookResult<Response>
  > {
    const hookInput: BaseInput & ElicitationResultHookInput = {
      ...dependencies.createBaseHookInput(permissionMode),
      hook_event_name: 'ElicitationResult',
      mcp_server_name: serverName,
      elicitation_id: elicitationId,
      mode,
      action,
      content,
    }
    const { response: elicitationResultResponse, blockingError } =
      await executeAndCollect(
        hookInput,
        serverName,
        signal,
        timeoutMs,
        'ElicitationResult',
      )
    return { elicitationResultResponse, blockingError }
  }

  return { executeElicitationHooks, executeElicitationResultHooks }
}
