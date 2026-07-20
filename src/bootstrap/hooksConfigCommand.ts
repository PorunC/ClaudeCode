import type { HooksConfigCommandRuntime } from '../application/ports/hooksConfigCommand.js'
import { logEvent } from '../services/analytics/index.js'
import { getTools } from '../tools.js'

export type HooksConfigCommandDependencies<PermissionContext> = Readonly<{
  recordOpen(): void
  getTools(permissionContext: PermissionContext): ReadonlyArray<{
    name: string
  }>
}>

export function createHooksConfigCommandRuntime<PermissionContext>(
  dependencies: HooksConfigCommandDependencies<PermissionContext>,
): HooksConfigCommandRuntime<PermissionContext> {
  return Object.freeze({
    recordOpen: dependencies.recordOpen,
    listToolNames(permissionContext) {
      return dependencies.getTools(permissionContext).map(tool => tool.name)
    },
  })
}

export const hooksConfigCommandRuntime = createHooksConfigCommandRuntime({
  getTools,
  recordOpen() {
    logEvent('tengu_hooks_command', {})
  },
})
