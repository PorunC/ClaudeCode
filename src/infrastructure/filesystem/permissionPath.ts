import { getPlatform, type Platform } from '../../utils/platform.js'
import { windowsPathToPosixPath } from '../../utils/windowsPaths.js'

export type PermissionPathDependencies = Readonly<{
  getPlatform: () => Platform
  windowsPathToPosixPath: (path: string) => string
}>

const defaultDependencies: PermissionPathDependencies = {
  getPlatform,
  windowsPathToPosixPath,
}

/** Convert a platform path to the POSIX form used by permission patterns. */
export function toPosixPermissionPath(
  path: string,
  dependencies: PermissionPathDependencies = defaultDependencies,
): string {
  return dependencies.getPlatform() === 'windows'
    ? dependencies.windowsPathToPosixPath(path)
    : path
}
