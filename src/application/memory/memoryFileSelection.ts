export type MemorySelectionFile = Readonly<{
  path: string
  type: string
  parent?: string
  isNested?: boolean
}>

export type MemoryFileSelectionQuery = Readonly<{
  getFiles(): Promise<readonly MemorySelectionFile[]>
  getUserMemoryPath(): string
  getProjectMemoryPath(): string
  isProjectInGitRepo(): boolean
}>
