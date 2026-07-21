import { join } from 'path'
import type {
  MemoryFileSelectionQuery,
  MemorySelectionFile,
} from '../../application/memory/memoryFileSelection.js'

export type MemoryFileSelectionDependencies = Readonly<{
  getFiles(): Promise<readonly MemorySelectionFile[]>
  getConfigHomeDirectory(): string
  getOriginalCwd(): string
  getDisplayPath(path: string): string
  isProjectInGitRepo(cwd: string): boolean
}>

/** Adapt live filesystem and process context to the selector query port. */
export function createMemoryFileSelectionQuery(
  dependencies: MemoryFileSelectionDependencies,
): MemoryFileSelectionQuery {
  return {
    // Keep the memoized Promise identity required by React Suspense.
    getFiles: dependencies.getFiles,

    getUserMemoryPath() {
      return join(dependencies.getConfigHomeDirectory(), 'CLAUDE.md')
    },

    getProjectMemoryPath() {
      return join(dependencies.getOriginalCwd(), 'CLAUDE.md')
    },

    getDisplayPath: dependencies.getDisplayPath,

    isProjectInGitRepo() {
      return dependencies.isProjectInGitRepo(
        dependencies.getOriginalCwd(),
      )
    },
  }
}
