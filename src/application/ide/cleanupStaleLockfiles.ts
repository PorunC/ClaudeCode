export type IdeLockfileLivenessInfo = Readonly<{
  pid?: number
  port: number
  runningInWindows: boolean
}>

export type CleanupStaleIdeLockfilesDependencies = Readonly<{
  listLockfiles(): Promise<string[]>
  readLockfile(path: string): Promise<IdeLockfileLivenessInfo | null>
  resolveHost(runningInWindows: boolean, port: number): Promise<string>
  isProcessRunning(pid: number): boolean
  isWsl(): boolean
  isConnectionResponding(host: string, port: number): Promise<boolean>
  removeLockfile(path: string): Promise<void>
  reportError(error: unknown): void
}>

export type CleanupStaleIdeLockfilesUseCase = () => Promise<void>

/** Remove unreadable or unreachable IDE lockfiles while preserving WSL PID semantics. */
export function createCleanupStaleIdeLockfilesUseCase(
  dependencies: CleanupStaleIdeLockfilesDependencies,
): CleanupStaleIdeLockfilesUseCase {
  const removeLockfile = async (path: string): Promise<void> => {
    try {
      await dependencies.removeLockfile(path)
    } catch (error) {
      dependencies.reportError(error)
    }
  }

  return async function cleanupStaleIdeLockfiles() {
    try {
      const lockfiles = await dependencies.listLockfiles()

      for (const lockfilePath of lockfiles) {
        const lockfileInfo = await dependencies.readLockfile(lockfilePath)

        if (!lockfileInfo) {
          await removeLockfile(lockfilePath)
          continue
        }

        const host = await dependencies.resolveHost(
          lockfileInfo.runningInWindows,
          lockfileInfo.port,
        )
        let shouldDelete = false

        if (lockfileInfo.pid) {
          if (!dependencies.isProcessRunning(lockfileInfo.pid)) {
            if (!dependencies.isWsl()) {
              shouldDelete = true
            } else if (
              !(await dependencies.isConnectionResponding(
                host,
                lockfileInfo.port,
              ))
            ) {
              shouldDelete = true
            }
          }
        } else if (
          !(await dependencies.isConnectionResponding(
            host,
            lockfileInfo.port,
          ))
        ) {
          shouldDelete = true
        }

        if (shouldDelete) await removeLockfile(lockfilePath)
      }
    } catch (error) {
      dependencies.reportError(error)
    }
  }
}
