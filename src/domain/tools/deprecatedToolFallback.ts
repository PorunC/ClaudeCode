/**
 * Allows compatibility fallback only when the requested name is an explicit
 * deprecated alias. A hidden tool's primary name must stay unavailable.
 */
export function selectDeprecatedAliasFallback<
  ToolType extends { aliases?: readonly string[] },
>(
  availableTool: ToolType | undefined,
  requestedName: string,
  resolveFallbackTool: (toolName: string) => ToolType | undefined,
): ToolType | undefined {
  if (availableTool) {
    return availableTool
  }

  const fallbackTool = resolveFallbackTool(requestedName)
  return fallbackTool?.aliases?.includes(requestedName)
    ? fallbackTool
    : undefined
}
