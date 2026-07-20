export type SdkPermissionRequestInput<Context, PermissionSuggestion> = Readonly<{
  toolName: string
  toolUseID: string
  input: Record<string, unknown>
  toolUseContext: Context
  permissionMode: string | undefined
  suggestions: PermissionSuggestion[] | undefined
  signal: AbortSignal
}>

export type SdkPermissionRequestDecision =
  | {
      behavior: 'allow'
      updatedInput: Record<string, unknown>
      userModified: false
      decisionReason: {
        type: 'hook'
        hookName: 'PermissionRequest'
      }
    }
  | {
      behavior: 'deny'
      message: string
      decisionReason: {
        type: 'hook'
        hookName: 'PermissionRequest'
      }
    }

/** SDK-facing use case boundary for resolving PermissionRequest Hooks. */
export type SdkPermissionRequestRuntime<Context, PermissionSuggestion> =
  Readonly<{
    resolvePermissionRequest(
      input: SdkPermissionRequestInput<Context, PermissionSuggestion>,
    ): Promise<SdkPermissionRequestDecision | undefined>
  }>
