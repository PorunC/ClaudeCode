import type {
  HeadlessPermissionRequestRuntime,
} from '../ports/headlessPermissionRequest.js'
import type { PermissionRequestHookInput } from '../ports/permissionRequestHooks.js'

export type HeadlessPermissionRequestHookResult<PermissionUpdate> = Readonly<{
  permissionRequestResult?: Readonly<{
    behavior: string
    updatedInput?: Record<string, unknown>
    updatedPermissions?: PermissionUpdate[]
    message?: string
    interrupt?: boolean
  }>
}>

export type HeadlessPermissionRequestDependencies<
  Context,
  PermissionSuggestion,
  PermissionUpdate,
> = Readonly<{
  executePermissionRequestHooks(
    input: PermissionRequestHookInput<Context, PermissionSuggestion>,
  ): AsyncIterable<HeadlessPermissionRequestHookResult<PermissionUpdate>>
  persistPermissionUpdates(updates: PermissionUpdate[]): void
  updatePermissionContext(context: Context, updates: PermissionUpdate[]): void
  interrupt(context: Context, toolName: string, message: string | undefined): void
}>

/** Resolve the first actionable PermissionRequest Hook result for headless use. */
export function createHeadlessPermissionRequestResolver<
  Context,
  PermissionSuggestion,
  PermissionUpdate,
>(
  dependencies: HeadlessPermissionRequestDependencies<
    Context,
    PermissionSuggestion,
    PermissionUpdate
  >,
): HeadlessPermissionRequestRuntime<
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
          updatedInput: decision.updatedInput ?? input.input,
          decisionReason: {
            type: 'hook',
            hookName: 'PermissionRequest',
          },
        }
      }
      if (decision?.behavior === 'deny') {
        if (decision.interrupt) {
          dependencies.interrupt(
            input.toolUseContext,
            input.toolName,
            decision.message,
          )
        }
        return {
          behavior: 'deny',
          message: decision.message || 'Permission denied by hook',
          decisionReason: {
            type: 'hook',
            hookName: 'PermissionRequest',
            reason: decision.message,
          },
        }
      }
    }
    return undefined
  }
}
