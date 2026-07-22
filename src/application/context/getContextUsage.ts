export type GetContextUsageInput<Message> = Readonly<{
  messages: Message[]
  customSystemPrompt?: string
  appendSystemPrompt?: string
}>

export type ContextUsageCollectionInput<
  State,
  Message,
  Tools,
  AgentDefinitions,
> = Readonly<{
  messages: Message[]
  getAppState(): State
  options: Readonly<{
    mainLoopModel: string
    tools: Tools
    agentDefinitions: AgentDefinitions
    customSystemPrompt?: string
    appendSystemPrompt?: string
  }>
}>

export type GetContextUsageDependencies<
  State,
  Message,
  Tools,
  AgentDefinitions,
  Data,
> = Readonly<{
  getAppState(): State
  getMainLoopModel(): string
  buildTools(state: State): Tools
  getAgentDefinitions(state: State): AgentDefinitions
  collectContextData(
    input: ContextUsageCollectionInput<
      State,
      Message,
      Tools,
      AgentDefinitions
    >,
  ): Promise<Data>
}>

/** Assemble the current runtime view and delegate context usage collection. */
export function createGetContextUsageUseCase<
  State,
  Message,
  Tools,
  AgentDefinitions,
  Data,
>(
  dependencies: GetContextUsageDependencies<
    State,
    Message,
    Tools,
    AgentDefinitions,
    Data
  >,
): (input: GetContextUsageInput<Message>) => Promise<Data> {
  return input => {
    const appState = dependencies.getAppState()
    return dependencies.collectContextData({
      messages: input.messages,
      getAppState: dependencies.getAppState,
      options: {
        mainLoopModel: dependencies.getMainLoopModel(),
        tools: dependencies.buildTools(appState),
        agentDefinitions: dependencies.getAgentDefinitions(appState),
        customSystemPrompt: input.customSystemPrompt,
        appendSystemPrompt: input.appendSystemPrompt,
      },
    })
  }
}
