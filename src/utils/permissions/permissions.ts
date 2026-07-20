/** Compatibility facade for the permission runtime and Bootstrap checker. */
export * from './permissionRuntime.js'
export { createPermissionRequestMessage } from '../../bootstrap/permissionRequestMessage.js'
export { getRuleByContentsForToolName } from '../../bootstrap/permissionRuleSelection.js'
export { hasPermissionsToUseTool } from '../../bootstrap/permissionRequestHooks.js'
