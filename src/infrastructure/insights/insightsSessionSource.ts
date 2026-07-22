import { readdir } from 'fs/promises'
import { join } from 'path'
import type { InsightsSessionFile } from '../../application/insights/scanInsightsSessions.js'
import { getSessionFilesWithMtime } from '../session/sessionFileMetadata.js'
import { getProjectsDir } from '../session/sessionPaths.js'

type ProjectDirectoryEntry = {
  name: string
  isDirectory(): boolean
}

export type InsightsSessionSourceSystem = Readonly<{
  getProjectsDirectory(): string
  readDirectory(path: string): Promise<ProjectDirectoryEntry[]>
  readSessionFiles(
    projectDirectory: string,
  ): Promise<ReadonlyMap<string, InsightsSessionFile>>
  yieldToEventLoop(): Promise<void>
}>

export type InsightsSessionSource = Readonly<{
  listProjectDirectories(): Promise<string[]>
  listSessionFiles(
    projectDirectory: string,
  ): Promise<ReadonlyMap<string, InsightsSessionFile>>
  yieldToEventLoop(): Promise<void>
}>

const productionSystem: InsightsSessionSourceSystem = {
  getProjectsDirectory: getProjectsDir,
  readDirectory: path => readdir(path, { withFileTypes: true }),
  readSessionFiles: getSessionFilesWithMtime,
  yieldToEventLoop: () =>
    new Promise<void>(resolve => setImmediate(resolve)),
}

export function createInsightsSessionSource(
  system: InsightsSessionSourceSystem = productionSystem,
): InsightsSessionSource {
  async function listProjectDirectories(): Promise<string[]> {
    const projectsDirectory = system.getProjectsDirectory()
    try {
      const entries = await system.readDirectory(projectsDirectory)
      return entries
        .filter(entry => entry.isDirectory())
        .map(entry => join(projectsDirectory, entry.name))
    } catch {
      return []
    }
  }

  return {
    listProjectDirectories,
    listSessionFiles: system.readSessionFiles,
    yieldToEventLoop: system.yieldToEventLoop,
  }
}

export const insightsSessionSource = createInsightsSessionSource()
