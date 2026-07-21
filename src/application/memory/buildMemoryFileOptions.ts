import {
  buildMemoryFileOptions,
  prepareMemorySelectionCandidates,
  type MemoryFileOption,
  type MemorySelectionFile,
} from '../../domain/memory/memoryFileOptions.js'
import type { MemoryFileSelectionQuery } from './memoryFileSelection.js'

export type MemoryFileOptionsUseCase = Readonly<{
  build(existingFiles: readonly MemorySelectionFile[]): MemoryFileOption[]
}>

/** Enrich pure memory-file rules with runtime path and repository context. */
export function createMemoryFileOptionsUseCase(
  memoryFiles: MemoryFileSelectionQuery,
): MemoryFileOptionsUseCase {
  return {
    build(existingFiles) {
      const userMemoryPath = memoryFiles.getUserMemoryPath()
      const projectMemoryPath = memoryFiles.getProjectMemoryPath()
      const candidates = prepareMemorySelectionCandidates({
        existingFiles,
        userMemoryPath,
        projectMemoryPath,
      })
      const files = candidates.map(file => ({
        file,
        displayPath: memoryFiles.getDisplayPath(file.path),
        projectIsInGitRepo: memoryFiles.isProjectInGitRepo(),
      }))

      return buildMemoryFileOptions({
        files,
        userMemoryPath,
        projectMemoryPath,
      })
    },
  }
}
