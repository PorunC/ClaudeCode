export type WorkspaceDirectoryPathKind =
  | 'directory'
  | 'notADirectory'
  | 'notFound'

export type AddDirectoryResult =
  | {
      resultType: 'success'
      absolutePath: string
    }
  | {
      resultType: 'emptyPath'
    }
  | {
      resultType: 'pathNotFound' | 'notADirectory'
      directoryPath: string
      absolutePath: string
    }
  | {
      resultType: 'alreadyInWorkingDirectory'
      directoryPath: string
      workingDir: string
    }

export type WorkspaceDirectoryCandidate = Readonly<{
  directoryPath: string
  absolutePath: string
  pathKind: WorkspaceDirectoryPathKind
  workingDirectories: readonly string[]
}>

/** Apply workspace-directory rules to an already resolved and inspected path. */
export function assessWorkspaceDirectoryCandidate(
  candidate: WorkspaceDirectoryCandidate,
  pathInWorkingDirectory: (path: string, workingDirectory: string) => boolean,
): AddDirectoryResult {
  if (candidate.pathKind === 'notFound') {
    return {
      resultType: 'pathNotFound',
      directoryPath: candidate.directoryPath,
      absolutePath: candidate.absolutePath,
    }
  }

  if (candidate.pathKind === 'notADirectory') {
    return {
      resultType: 'notADirectory',
      directoryPath: candidate.directoryPath,
      absolutePath: candidate.absolutePath,
    }
  }

  for (const workingDirectory of candidate.workingDirectories) {
    if (pathInWorkingDirectory(candidate.absolutePath, workingDirectory)) {
      return {
        resultType: 'alreadyInWorkingDirectory',
        directoryPath: candidate.directoryPath,
        workingDir: workingDirectory,
      }
    }
  }

  return {
    resultType: 'success',
    absolutePath: candidate.absolutePath,
  }
}
