import {
  mergeWorkspaceSearchMatches,
  parseWorkspaceSearchLine,
  type WorkspaceSearchMatch,
} from '../../domain/search/workspaceSearchMatch.js'

export {
  parseWorkspaceSearchLine,
  workspaceSearchMatchKey,
} from '../../domain/search/workspaceSearchMatch.js'
export type { WorkspaceSearchMatch } from '../../domain/search/workspaceSearchMatch.js'

const MAX_MATCHES_PER_FILE = 10
const MAX_TOTAL_MATCHES = 500

export type SearchWorkspaceContentRequest = Readonly<{
  query: string
  signal: AbortSignal
  abort(): void
  updateMatches(
    update: (
      current: readonly WorkspaceSearchMatch[],
    ) => readonly WorkspaceSearchMatch[],
  ): void
  onTruncated(): void
}>

export type SearchWorkspaceContent = (
  request: SearchWorkspaceContentRequest,
) => Promise<void>

export type SearchWorkspaceContentDependencies = Readonly<{
  getWorkspaceRoot(): string
  toDisplayPath(workspaceRoot: string, filePath: string): string
  streamLines(
    query: string,
    workspaceRoot: string,
    maxMatchesPerFile: number,
    signal: AbortSignal,
    onLines: (lines: readonly string[]) => void,
  ): Promise<void>
}>

/** Stream, project, merge, and cap one global workspace search. */
export function createSearchWorkspaceContent(
  dependencies: SearchWorkspaceContentDependencies,
): SearchWorkspaceContent {
  return async request => {
    const workspaceRoot = dependencies.getWorkspaceRoot()
    let collected = 0

    try {
      await dependencies.streamLines(
        request.query,
        workspaceRoot,
        MAX_MATCHES_PER_FILE,
        request.signal,
        lines => {
          if (request.signal.aborted) return

          const parsed: WorkspaceSearchMatch[] = []
          for (const line of lines) {
            const match = parseWorkspaceSearchLine(line)
            if (!match) continue
            parsed.push({
              ...match,
              file: dependencies.toDisplayPath(
                workspaceRoot,
                match.file,
              ),
            })
          }
          if (parsed.length === 0) return

          collected += parsed.length
          request.updateMatches(
            current =>
              mergeWorkspaceSearchMatches(
                current,
                parsed,
                MAX_TOTAL_MATCHES,
              ),
          )

          if (collected >= MAX_TOTAL_MATCHES) {
            request.abort()
            request.onTruncated()
          }
        },
      )
    } finally {
      if (!request.signal.aborted && collected === 0) {
        request.updateMatches(current =>
          current.length > 0 ? [] : current,
        )
      }
    }
  }
}
