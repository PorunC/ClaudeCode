import { join } from 'path'

export type SessionFileExistenceDependencies = {
  getOriginalCwd(): string
  getProjectDir(cwd: string): string
  getFileSystem(): {
    statSync(path: string): unknown
  }
}

/** Check the original project's transcript location without leaking fs errors. */
export function doesSessionFileExist(
  dependencies: SessionFileExistenceDependencies,
  sessionId: string,
): boolean {
  const projectDir = dependencies.getProjectDir(dependencies.getOriginalCwd())
  const sessionFile = join(projectDir, `${sessionId}.jsonl`)
  const fileSystem = dependencies.getFileSystem()

  try {
    fileSystem.statSync(sessionFile)
    return true
  } catch {
    return false
  }
}
