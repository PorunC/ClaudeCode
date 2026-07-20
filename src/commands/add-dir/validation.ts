import { addDirWorkspaceDirectoryUseCase } from '../../bootstrap/workspaceDirectory.js'
import type { AddDirectoryResult } from '../../domain/permissions/workspaceDirectory.js'
import type { ToolPermissionContext } from '../../Tool.js'

export type { AddDirectoryResult }
export {
  formatAddDirectoryResult as addDirHelpMessage,
} from '../../presentation/permissions/workspaceDirectoryMessages.js'

/** Historical validation entrypoint retained for startup and restored callers. */
export function validateDirectoryForWorkspace(
  directoryPath: string,
  permissionContext: ToolPermissionContext,
): Promise<AddDirectoryResult> {
  return addDirWorkspaceDirectoryUseCase.validate(
    directoryPath,
    permissionContext,
  )
}
