/** Fixed API tool-prompt preamble charged once per token-count request. */
export const TOOL_TOKEN_COUNT_OVERHEAD = 500

/** Remove one shared tool preamble without allowing a negative estimate. */
export function removeToolTokenCountOverhead(totalTokens: number): number {
  return Math.max(0, totalTokens - TOOL_TOKEN_COUNT_OVERHEAD)
}
