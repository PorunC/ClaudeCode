import { createWorkspaceDirectoryUseCase } from '../application/permissions/workspaceDirectory.js'
import type { ToolPermissionContext } from '../Tool.js'
import { getDirectoryCompletions } from '../infrastructure/filesystem/directoryCompletion.js'
import {
  inspectWorkspaceDirectoryPath,
  resolveWorkspaceDirectoryPath,
} from '../infrastructure/filesystem/workspaceDirectoryPath.js'
import {
  applyPermissionUpdate,
  persistPermissionUpdate,
} from '../utils/permissions/PermissionUpdate.js'
import { pathInWorkingPath } from '../utils/permissions/filesystem.js'
import { SandboxManager } from '../utils/sandbox/sandbox-adapter.js'
import {
  getAdditionalDirectoriesForClaudeMd,
  getOriginalCwd,
  setAdditionalDirectoriesForClaudeMd,
} from './state.js'

const sharedDependencies = {
  resolvePath: resolveWorkspaceDirectoryPath,
  inspectPath: inspectWorkspaceDirectoryPath,
  listWorkingDirectories: (context: ToolPermissionContext) => [
    ...new Set([
      getOriginalCwd(),
      ...context.additionalWorkingDirectories.keys(),
    ]),
  ],
  pathInWorkingDirectory: pathInWorkingPath,
  completePath: getDirectoryCompletions,
  applyPermissionUpdate,
  persistPermissionUpdate,
}

/** Production workflow for `/add-dir`, including eager runtime access refresh. */
export const addDirWorkspaceDirectoryUseCase =
  createWorkspaceDirectoryUseCase<ToolPermissionContext>({
    ...sharedDependencies,
    synchronizeRuntimeDirectory: path => {
      const currentDirectories = getAdditionalDirectoriesForClaudeMd()
      if (!currentDirectories.includes(path)) {
        setAdditionalDirectoriesForClaudeMd([...currentDirectories, path])
      }
      SandboxManager.refreshConfig()
    },
  })

/** Production workflow for `/permissions`, whose settings subscription owns refresh. */
export const permissionsWorkspaceDirectoryUseCase =
  createWorkspaceDirectoryUseCase<ToolPermissionContext>(sharedDependencies)
