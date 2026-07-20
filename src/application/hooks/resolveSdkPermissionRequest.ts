import type {
  SdkPermissionRequestInput,
  SdkPermissionRequestRuntime,
} from '../ports/sdkPermissionRequest.js'

export type PermissionRequestHookResult<PermissionUpdate> = Readonly<{
  permissionRequestResult?: Readonly<{
    behavior: string
    updatedInput?: Record<string, unknown>
    updatedPermissions?: PermissionUpdate[]
    message?: string
  }>
}>

export type SdkPermissionRequestDependencies<
  Context,
  PermissionSuggestion,
  PermissionUpdate,
> = Readonly<{
  executePermissionRequestHooks(
    input: SdkPermissionRequestInput<Context, PermissionSuggestion>,
  ): AsyncIterable<PermissionRequestHookResult<PermissionUpdate>>
  persistPermissionUpdates(updates: PermissionUpdate[]): void
  updatePermissionContext(context: Context, updates: PermissionUpdate[]): void
}>

/** Resolve the first actionable SDK PermissionRequest Hook result. */
export function createSdkPermissionRequestResolver<
  Context,
  PermissionSuggestion,
  PermissionUpdate,
>(
  dependencies: SdkPermissionRequestDependencies<
    Context,
    PermissionSuggestion,
    PermissionUpdate
  >,
): SdkPermissionRequestRuntime<
  Context,
  PermissionSuggestion
>['resolvePermissionRequest'] {
  return async input => {
    for await (const hookResult of
      dependencies.executePermissionRequestHooks(input)) {
      const decision = hookResult.permissionRequestResult
      if (decision?.behavior === 'allow') {
        const permissionUpdates = decision.updatedPermissions ?? []
        if (permissionUpdates.length > 0) {
          dependencies.persistPermissionUpdates(permissionUpdates)
          dependencies.updatePermissionContext(
            input.toolUseContext,
            permissionUpdates,
          )
        }
        return {
          behavior: 'allow',
          updatedInput: decision.updatedInput || input.input,
          userModified: false,
          decisionReason: {
            type: 'hook',
            hookName: 'PermissionRequest',
          },
        }
      }
      if (decision?.behavior === 'deny') {
        return {
          behavior: 'deny',
          message:
            decision.message || 'Permission denied by PermissionRequest hook',
          decisionReason: {
            type: 'hook',
            hookName: 'PermissionRequest',
          },
        }
      }
    }
    return undefined
  }
}
