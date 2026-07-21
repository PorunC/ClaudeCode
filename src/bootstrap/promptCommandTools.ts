import type { ToolUseContext } from '../Tool.js'

/** Replace command-scoped allow rules on a copied prompt execution context. */
export function withPromptCommandTools(
  context: ToolUseContext,
  allowedTools: string[],
): ToolUseContext {
  return {
    ...context,
    getAppState() {
      const appState = context.getAppState()
      return {
        ...appState,
        toolPermissionContext: {
          ...appState.toolPermissionContext,
          alwaysAllowRules: {
            ...appState.toolPermissionContext.alwaysAllowRules,
            command: allowedTools,
          },
        },
      }
    },
  }
}
