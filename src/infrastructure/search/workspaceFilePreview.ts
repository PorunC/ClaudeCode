import { resolve } from 'path'
import { getCwd } from '../../utils/cwd.js'
import {
  readFileInRange,
  type ReadFileRangeResult,
} from '../../utils/readFileInRange.js'

export type WorkspaceFilePreviewDependencies = Readonly<{
  getCwd(): string
  resolvePath(cwd: string, filePath: string): string
  readFileRange(
    filePath: string,
    offset: number,
    maxLines: number,
    maxBytes: number | undefined,
    signal: AbortSignal,
  ): Promise<Pick<ReadFileRangeResult, 'content'>>
}>

const defaultDependencies: WorkspaceFilePreviewDependencies = {
  getCwd,
  resolvePath: resolve,
  readFileRange: readFileInRange,
}

/** Resolve and read a line range from the active workspace. */
export async function readWorkspaceFilePreviewRange(
  filePath: string,
  offset: number,
  maxLines: number,
  signal: AbortSignal,
  dependencies: WorkspaceFilePreviewDependencies = defaultDependencies,
): Promise<string> {
  const absolutePath = dependencies.resolvePath(
    dependencies.getCwd(),
    filePath,
  )
  const result = await dependencies.readFileRange(
    absolutePath,
    offset,
    maxLines,
    undefined,
    signal,
  )
  return result.content
}
