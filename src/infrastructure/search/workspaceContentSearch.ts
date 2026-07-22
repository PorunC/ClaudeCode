import type { SearchWorkspaceContentDependencies } from '../../application/search/searchWorkspaceContent.js'
import { getCwd } from '../../utils/cwd.js'
import { relativePath } from '../../utils/permissions/filesystem.js'
import { ripGrepStream } from '../../utils/ripgrep.js'

export type WorkspaceContentSearchInfrastructureDependencies = Readonly<{
  getCwd(): string
  relativePath(from: string, to: string): string
  ripGrepStream(
    args: string[],
    target: string,
    signal: AbortSignal,
    onLines: (lines: string[]) => void,
  ): Promise<void>
}>

const defaultDependencies: WorkspaceContentSearchInfrastructureDependencies = {
  getCwd,
  relativePath,
  ripGrepStream,
}

/** Bind workspace paths and the exact interactive ripgrep invocation. */
export function createWorkspaceContentSearchInfrastructure(
  dependencies: WorkspaceContentSearchInfrastructureDependencies =
    defaultDependencies,
): SearchWorkspaceContentDependencies {
  return {
    getWorkspaceRoot: () => dependencies.getCwd(),
    toDisplayPath(workspaceRoot, filePath) {
      const relative = dependencies.relativePath(
        workspaceRoot,
        filePath,
      )
      return relative.startsWith('..') ? filePath : relative
    },
    streamLines(query, workspaceRoot, maxMatchesPerFile, signal, onLines) {
      return dependencies.ripGrepStream(
        [
          '-n',
          '--no-heading',
          '-i',
          '-m',
          String(maxMatchesPerFile),
          '-F',
          '-e',
          query,
        ],
        workspaceRoot,
        signal,
        onLines,
      )
    },
  }
}

export const workspaceContentSearchInfrastructure =
  createWorkspaceContentSearchInfrastructure()
