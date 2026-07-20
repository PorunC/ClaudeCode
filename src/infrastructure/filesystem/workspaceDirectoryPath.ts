import { stat } from 'fs/promises'
import { resolve } from 'path'
import type { WorkspaceDirectoryPathKind } from '../../domain/permissions/workspaceDirectory.js'
import { expandPath } from '../../utils/path.js'

type DirectoryStat = Readonly<{
  isDirectory(): boolean
}>

export type WorkspaceDirectoryPathResolutionDependencies = Readonly<{
  expandPath(path: string): string
  resolvePath(path: string): string
}>

const defaultResolutionDependencies: WorkspaceDirectoryPathResolutionDependencies = {
  expandPath,
  resolvePath: resolve,
}

/** Resolve user path syntax to the canonical storage key used by permissions. */
export function resolveWorkspaceDirectoryPath(
  directoryPath: string,
  dependencies: WorkspaceDirectoryPathResolutionDependencies =
    defaultResolutionDependencies,
): string {
  // resolve() strips the trailing slash expandPath can leave on absolute inputs.
  return dependencies.resolvePath(dependencies.expandPath(directoryPath))
}

/** Inspect a candidate path while preserving the command's historical errno policy. */
export async function inspectWorkspaceDirectoryPath(
  absolutePath: string,
  statPath: (path: string) => Promise<DirectoryStat> = stat,
): Promise<WorkspaceDirectoryPathKind> {
  try {
    const stats = await statPath(absolutePath)
    return stats.isDirectory() ? 'directory' : 'notADirectory'
  } catch (error) {
    const code =
      error &&
      typeof error === 'object' &&
      'code' in error &&
      typeof error.code === 'string'
        ? error.code
        : undefined
    if (
      code === 'ENOENT' ||
      code === 'ENOTDIR' ||
      code === 'EACCES' ||
      code === 'EPERM'
    ) {
      return 'notFound'
    }
    throw error
  }
}
