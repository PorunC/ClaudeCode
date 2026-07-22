export type McpServerChangeState<
  SdkConfig,
  SdkClient,
  SdkTool,
  DynamicState,
> = {
  sdkConfigs: Record<string, SdkConfig>
  sdkClients: SdkClient[]
  sdkTools: SdkTool[]
  dynamicState: DynamicState
}

export type McpServerChangeResult<
  Response,
  SdkConfig,
  SdkClient,
  SdkTool,
  DynamicState,
> = {
  response: Response
  newSdkState: {
    configs: Record<string, SdkConfig>
    clients: SdkClient[]
    tools: SdkTool[]
  }
  newDynamicState: DynamicState
  sdkServersChanged: boolean
}

export type McpServerChangeCoordinatorOptions<
  Servers,
  Response,
  SdkConfig,
  SdkClient,
  SdkTool,
  DynamicState,
  PublicationState,
> = {
  initialResponse: Response
  getState: () => McpServerChangeState<
    SdkConfig,
    SdkClient,
    SdkTool,
    DynamicState
  >
  applyChanges: (
    servers: Servers,
    state: McpServerChangeState<
      SdkConfig,
      SdkClient,
      SdkTool,
      DynamicState
    >,
  ) => Promise<
    McpServerChangeResult<
      Response,
      SdkConfig,
      SdkClient,
      SdkTool,
      DynamicState
    >
  >
  commitState: (
    result: McpServerChangeResult<
      Response,
      SdkConfig,
      SdkClient,
      SdkTool,
      DynamicState
    >,
  ) => void
  captureSdkPublicationState: (
    state: McpServerChangeState<
      SdkConfig,
      SdkClient,
      SdkTool,
      DynamicState
    >,
  ) => PublicationState
  publishSdkTools: (
    previousState: PublicationState,
    newClients: readonly SdkClient[],
    newTools: readonly SdkTool[],
  ) => void
}

export type McpServerChangeResponse<Response> = {
  response: Response
  sdkServersChanged: boolean
}

/** Serialize MCP server mutations while preserving commit and publication order. */
export function createMcpServerChangeCoordinator<
  Servers,
  Response,
  SdkConfig,
  SdkClient,
  SdkTool,
  DynamicState,
  PublicationState,
>(
  options: McpServerChangeCoordinatorOptions<
    Servers,
    Response,
    SdkConfig,
    SdkClient,
    SdkTool,
    DynamicState,
    PublicationState
  >,
): (
  servers: Servers,
) => Promise<McpServerChangeResponse<Response>> {
  let pending = Promise.resolve({
    response: options.initialResponse,
    sdkServersChanged: false,
  })

  return (servers: Servers) => {
    const doWork = async (): Promise<McpServerChangeResponse<Response>> => {
      const previousState = options.getState()
      const publicationState =
        options.captureSdkPublicationState(previousState)
      const result = await options.applyChanges(servers, previousState)

      options.commitState(result)
      if (result.sdkServersChanged) {
        options.publishSdkTools(
          publicationState,
          result.newSdkState.clients,
          result.newSdkState.tools,
        )
      }

      return {
        response: result.response,
        sdkServersChanged: result.sdkServersChanged,
      }
    }

    // Attach recovery to both branches so a rejected mutation does not poison
    // later queued updates, matching the legacy coordinator contract.
    pending = pending.then(doWork, doWork)
    return pending
  }
}
