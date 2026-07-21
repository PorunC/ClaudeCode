export type MemorySelectionFile = Readonly<{
  path: string
  type: string
  content?: string
  parent?: string
  isNested?: boolean
}>

export type MemorySelectionCandidate = MemorySelectionFile &
  Readonly<{ exists: boolean }>

export type MemoryFileOptionInput = Readonly<{
  file: MemorySelectionCandidate
  displayPath: string
  projectIsInGitRepo: boolean
}>

export type MemoryFileOption = Readonly<{
  label: string
  value: string
  description: string
}>

export function prepareMemorySelectionCandidates(input: {
  existingFiles: readonly MemorySelectionFile[]
  userMemoryPath: string
  projectMemoryPath: string
}): MemorySelectionCandidate[] {
  const hasUserMemory = input.existingFiles.some(
    file => file.path === input.userMemoryPath,
  )
  const hasProjectMemory = input.existingFiles.some(
    file => file.path === input.projectMemoryPath,
  )

  return [
    ...input.existingFiles
      .filter(file => file.type !== 'AutoMem' && file.type !== 'TeamMem')
      .map(file => ({ ...file, exists: true })),
    ...(hasUserMemory
      ? []
      : [
          {
            path: input.userMemoryPath,
            type: 'User',
            content: '',
            exists: false,
          },
        ]),
    ...(hasProjectMemory
      ? []
      : [
          {
            path: input.projectMemoryPath,
            type: 'Project',
            content: '',
            exists: false,
          },
        ]),
  ]
}

/** Build the stable file-option labels and hierarchy shown by `/memory`. */
export function buildMemoryFileOptions(input: {
  files: readonly MemoryFileOptionInput[]
  userMemoryPath: string
  projectMemoryPath: string
}): MemoryFileOption[] {
  const depths = new Map<string, number>()

  return input.files.map(({ file, displayPath, projectIsInGitRepo }) => {
    const existsLabel = file.exists ? '' : ' (new)'
    const depth = file.parent
      ? (depths.get(file.parent) ?? 0) + 1
      : 0
    depths.set(file.path, depth)
    const indent = depth > 0 ? '  '.repeat(depth - 1) : ''

    let label: string
    if (
      file.type === 'User' &&
      !file.isNested &&
      file.path === input.userMemoryPath
    ) {
      label = 'User memory'
    } else if (
      file.type === 'Project' &&
      !file.isNested &&
      file.path === input.projectMemoryPath
    ) {
      label = 'Project memory'
    } else if (depth > 0) {
      label = `${indent}L ${displayPath}${existsLabel}`
    } else {
      label = displayPath
    }

    let description: string
    if (file.type === 'User' && !file.isNested) {
      description = 'Saved in ~/.claude/CLAUDE.md'
    } else if (
      file.type === 'Project' &&
      !file.isNested &&
      file.path === input.projectMemoryPath
    ) {
      description = `${projectIsInGitRepo ? 'Checked in at' : 'Saved in'} ./CLAUDE.md`
    } else if (file.parent) {
      description = '@-imported'
    } else if (file.isNested) {
      description = 'dynamically loaded'
    } else {
      description = ''
    }

    return { label, value: file.path, description }
  })
}
