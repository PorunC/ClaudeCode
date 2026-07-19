/** Resolves a tool that is not present in the model-visible tool pool. */
export type FallbackToolResolver<ToolType = unknown> = (
  toolName: string,
) => ToolType | undefined
