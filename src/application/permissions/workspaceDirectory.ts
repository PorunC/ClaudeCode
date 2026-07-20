import {
  assessWorkspaceDirectoryCandidate,
  type AddDirectoryResult,
  type WorkspaceDirectoryPathKind,
} from '../../domain/permissions/workspaceDirectory.js'

export type WorkspaceDirectorySuggestion = Readonly<{
  id: string
  displayText: string
  description?: string
  metadata: Readonly<{ type: 'directory' }>
}>

export type AddWorkspaceDirectoryUpdate = Readonly<{
  type: 'addDirectories'
  directories: string[]
  destination: 'localSettings' | 'session'
}>

export type WorkspaceDirectoryRuntime<Context> = Readonly<{
  getPermissionContext(): Context
  setPermissionContext(context: Context): void
}>

export type AddWorkspaceDirectoryResult =
  | { kind: 'added' }
  | { kind: 'persistence-failed'; error: unknown }

export type WorkspaceDirectoryUseCase<Context> = Readonly<{
  validate(
    directoryPath: string,
    permissionContext: Context,
  ): Promise<AddDirectoryResult>
  complete(directoryPath: string): Promise<WorkspaceDirectorySuggestion[]>
  add(
    input: Readonly<{ path: string; remember: boolean }>,
    runtime: WorkspaceDirectoryRuntime<Context>,
  ): AddWorkspaceDirectoryResult
}>

export type WorkspaceDirectoryDependencies<Context> = Readonly<{
  resolvePath(directoryPath: string): string
  inspectPath(absolutePath: string): Promise<WorkspaceDirectoryPathKind>
  listWorkingDirectories(permissionContext: Context): readonly string[]
  pathInWorkingDirectory(path: string, workingDirectory: string): boolean
  completePath(directoryPath: string): Promise<WorkspaceDirectorySuggestion[]>
  applyPermissionUpdate(
    permissionContext: Context,
    update: AddWorkspaceDirectoryUpdate,
  ): Context
  persistPermissionUpdate(update: AddWorkspaceDirectoryUpdate): void
  synchronizeRuntimeDirectory?(path: string): void
}>

/** Coordinate validation, completion, and workspace permission updates. */
export function createWorkspaceDirectoryUseCase<Context>(
  dependencies: WorkspaceDirectoryDependencies<Context>,
): WorkspaceDirectoryUseCase<Context> {
  return {
    async validate(directoryPath, permissionContext) {
      if (!directoryPath) return { resultType: 'emptyPath' }

      const absolutePath = dependencies.resolvePath(directoryPath)
      const pathKind = await dependencies.inspectPath(absolutePath)
      const workingDirectories =
        pathKind === 'directory'
          ? dependencies.listWorkingDirectories(permissionContext)
          : []

      return assessWorkspaceDirectoryCandidate(
        {
          directoryPath,
          absolutePath,
          pathKind,
          workingDirectories,
        },
        dependencies.pathInWorkingDirectory,
      )
    },

    complete(directoryPath) {
      return dependencies.completePath(directoryPath)
    },

    add({ path, remember }, runtime) {
      const update: AddWorkspaceDirectoryUpdate = {
        type: 'addDirectories',
        directories: [path],
        destination: remember ? 'localSettings' : 'session',
      }
      const updatedContext = dependencies.applyPermissionUpdate(
        runtime.getPermissionContext(),
        update,
      )
      runtime.setPermissionContext(updatedContext)
      dependencies.synchronizeRuntimeDirectory?.(path)

      if (!remember) return { kind: 'added' }

      try {
        dependencies.persistPermissionUpdate(update)
        return { kind: 'added' }
      } catch (error) {
        return { kind: 'persistence-failed', error }
      }
    },
  }
}
