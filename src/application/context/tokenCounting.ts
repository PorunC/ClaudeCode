export type TokenFallbackDependencies<Message, ToolSchema> = {
  countPrimary(messages: Message[], tools: ToolSchema[]): Promise<number | null>
  countFallback(messages: Message[], tools: ToolSchema[]): Promise<number | null>
  errorMessage(error: unknown): string
  logDebug(message: string): void
  logError(error: unknown): void
}

/** Try the provider count endpoint before the low-output Messages fallback. */
export async function countTokensWithFallback<Message, ToolSchema>(
  messages: Message[],
  tools: ToolSchema[],
  dependencies: TokenFallbackDependencies<Message, ToolSchema>,
): Promise<number | null> {
  try {
    const result = await dependencies.countPrimary(messages, tools)
    if (result !== null) return result
    dependencies.logDebug(
      `countTokensWithFallback: API returned null, trying haiku fallback (${tools.length} tools)`,
    )
  } catch (error) {
    dependencies.logDebug(
      `countTokensWithFallback: API failed: ${dependencies.errorMessage(error)}`,
    )
    dependencies.logError(error)
  }

  try {
    const result = await dependencies.countFallback(messages, tools)
    if (result === null) {
      dependencies.logDebug(
        `countTokensWithFallback: haiku fallback also returned null (${tools.length} tools)`,
      )
    }
    return result
  } catch (error) {
    dependencies.logDebug(
      `countTokensWithFallback: haiku fallback failed: ${dependencies.errorMessage(error)}`,
    )
    dependencies.logError(error)
    return null
  }
}

export type ToolDefinitionTokenInput<Tool, PermissionContext, Agent> = {
  tools: readonly Tool[]
  getToolPermissionContext(): Promise<PermissionContext>
  agents: Agent[]
  model?: string
}

export type ToolDefinitionTokenDependencies<
  Tool extends { name: string },
  PermissionContext,
  Agent,
  ToolSchema,
> = {
  projectToolSchema(
    tool: Tool,
    context: {
      getToolPermissionContext(): Promise<PermissionContext>
      tools: readonly Tool[]
      agents: Agent[]
      model?: string
    },
  ): Promise<ToolSchema>
  countSchemas(schemas: ToolSchema[]): Promise<number | null>
  logDebug(message: string): void
}

/** Project tool definitions and count them in one bulk API request. */
export async function countToolDefinitionTokens<
  Tool extends { name: string },
  PermissionContext,
  Agent,
  ToolSchema,
>(
  input: ToolDefinitionTokenInput<Tool, PermissionContext, Agent>,
  dependencies: ToolDefinitionTokenDependencies<
    Tool,
    PermissionContext,
    Agent,
    ToolSchema
  >,
): Promise<number> {
  const schemas = await Promise.all(
    input.tools.map(tool =>
      dependencies.projectToolSchema(tool, {
        getToolPermissionContext: input.getToolPermissionContext,
        tools: input.tools,
        agents: input.agents,
        model: input.model,
      }),
    ),
  )
  const result = await dependencies.countSchemas(schemas)
  if (result === null || result === 0) {
    const toolNames = input.tools.map(tool => tool.name).join(', ')
    dependencies.logDebug(
      `countToolDefinitionTokens returned ${result} for ${input.tools.length} tools: ${toolNames.slice(0, 100)}${toolNames.length > 100 ? '...' : ''}`,
    )
  }
  return result ?? 0
}
