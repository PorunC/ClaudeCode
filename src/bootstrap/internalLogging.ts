import {
  logPermissionContext,
  type PermissionContextLoggingDependencies,
  type PermissionContextMoment,
} from '../application/telemetry/logPermissionContext.js'
import { createContainerIdentityReader } from '../infrastructure/environment/containerIdentity.js'
import { recordPermissionContext } from '../infrastructure/telemetry/permissionContextAnalytics.js'
import { jsonStringify } from '../utils/slowOperations.js'

const isInternalUser = () => process.env.USER_TYPE === 'ant'
const identityReader = createContainerIdentityReader(isInternalUser)

const dependencies: PermissionContextLoggingDependencies<unknown> = {
  isInternalUser,
  getKubernetesNamespace: identityReader.getKubernetesNamespace,
  serializeContext: jsonStringify,
  getContainerId: identityReader.getContainerId,
  record: recordPermissionContext,
}

export const getContainerId = identityReader.getContainerId

export function logPermissionContextForAnts<Context>(
  toolPermissionContext: Context | null,
  moment: PermissionContextMoment,
): Promise<void> {
  return logPermissionContext(dependencies, toolPermissionContext, moment)
}
