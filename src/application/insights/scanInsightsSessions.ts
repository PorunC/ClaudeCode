import type { LiteSessionInfo } from '../../domain/insights/sessionModels.js'

export type InsightsSessionFile = {
  path: string
  mtime: number
  size: number
}

export type ScanInsightsSessionsDependencies = Readonly<{
  listProjectDirectories(): Promise<string[]>
  listSessionFiles(
    projectDirectory: string,
  ): Promise<ReadonlyMap<string, InsightsSessionFile>>
  yieldToEventLoop(): Promise<void>
}>

export type ScanInsightsSessions = () => Promise<LiteSessionInfo[]>

/** Scan project metadata incrementally and return newest sessions first. */
export function createScanInsightsSessions(
  dependencies: ScanInsightsSessionsDependencies,
): ScanInsightsSessions {
  return async function scanInsightsSessions(): Promise<LiteSessionInfo[]> {
    const projectDirectories = await dependencies.listProjectDirectories()
    const sessions: LiteSessionInfo[] = []

    for (let index = 0; index < projectDirectories.length; index++) {
      const sessionFiles = await dependencies.listSessionFiles(
        projectDirectories[index]!,
      )
      for (const [sessionId, file] of sessionFiles) {
        sessions.push({
          sessionId,
          path: file.path,
          mtime: file.mtime,
          size: file.size,
        })
      }
      if (index % 10 === 9) await dependencies.yieldToEventLoop()
    }

    sessions.sort((left, right) => right.mtime - left.mtime)
    return sessions
  }
}
