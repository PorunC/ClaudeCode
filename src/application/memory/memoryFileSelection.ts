import type { MemorySelectionFile } from '../../domain/memory/memoryFileOptions.js'

export type { MemorySelectionFile } from '../../domain/memory/memoryFileOptions.js'

export type MemoryFileSelectionQuery = Readonly<{
  getFiles(): Promise<readonly MemorySelectionFile[]>
  getUserMemoryPath(): string
  getProjectMemoryPath(): string
  getDisplayPath(path: string): string
  isProjectInGitRepo(): boolean
}>
