export type NestedMemoryFile = Readonly<{
  type: string
}>

export type NestedMemoryAttachmentFlowDependencies<
  Context,
  PermissionContext,
  MemoryFile extends NestedMemoryFile,
  Attachment,
> = Readonly<{
  isPathAllowed(path: string, permissionContext: PermissionContext): boolean
  getOriginalCwd(): string
  getManagedAndUserConditionalRules(
    targetPath: string,
    processedPaths: Set<string>,
  ): Promise<readonly MemoryFile[]>
  getDirectoriesToProcess(
    targetPath: string,
    originalCwd: string,
  ): { nestedDirs: readonly string[]; cwdLevelDirs: readonly string[] }
  shouldSkipProjectLevel(): boolean
  getMemoryFilesForNestedDirectory(
    directory: string,
    targetPath: string,
    processedPaths: Set<string>,
  ): Promise<readonly MemoryFile[]>
  getConditionalRulesForCwdLevelDirectory(
    directory: string,
    targetPath: string,
    processedPaths: Set<string>,
  ): Promise<readonly MemoryFile[]>
  toAttachments(
    memoryFiles: readonly MemoryFile[],
    context: Context,
    triggerFilePath: string,
  ): readonly Attachment[]
  reportError(error: unknown): void
}>

export type NestedMemoryAttachmentFlowInput<Context, PermissionContext> =
  Readonly<{
    filePath: string
    context: Context
    permissionContext: PermissionContext
  }>

function filterProjectLevel<MemoryFile extends NestedMemoryFile>(
  memoryFiles: readonly MemoryFile[],
  skipProjectLevel: boolean,
): MemoryFile[] {
  if (!skipProjectLevel) return [...memoryFiles]
  return memoryFiles.filter(
    memoryFile => memoryFile.type !== 'Project' && memoryFile.type !== 'Local',
  )
}

/** Load nested memory sources in their established precedence order. */
export async function getNestedMemoryAttachments<
  Context,
  PermissionContext,
  MemoryFile extends NestedMemoryFile,
  Attachment,
>(
  input: NestedMemoryAttachmentFlowInput<Context, PermissionContext>,
  dependencies: NestedMemoryAttachmentFlowDependencies<
    Context,
    PermissionContext,
    MemoryFile,
    Attachment
  >,
): Promise<Attachment[]> {
  const attachments: Attachment[] = []

  try {
    if (!dependencies.isPathAllowed(input.filePath, input.permissionContext)) {
      return attachments
    }

    const processedPaths = new Set<string>()
    const managedUserRules =
      await dependencies.getManagedAndUserConditionalRules(
        input.filePath,
        processedPaths,
      )
    attachments.push(
      ...dependencies.toAttachments(
        managedUserRules,
        input.context,
        input.filePath,
      ),
    )

    const { nestedDirs, cwdLevelDirs } = dependencies.getDirectoriesToProcess(
      input.filePath,
      dependencies.getOriginalCwd(),
    )
    const skipProjectLevel = dependencies.shouldSkipProjectLevel()

    for (const directory of nestedDirs) {
      const memoryFiles = filterProjectLevel(
        await dependencies.getMemoryFilesForNestedDirectory(
          directory,
          input.filePath,
          processedPaths,
        ),
        skipProjectLevel,
      )
      attachments.push(
        ...dependencies.toAttachments(
          memoryFiles,
          input.context,
          input.filePath,
        ),
      )
    }

    for (const directory of cwdLevelDirs) {
      const conditionalRules = filterProjectLevel(
        await dependencies.getConditionalRulesForCwdLevelDirectory(
          directory,
          input.filePath,
          processedPaths,
        ),
        skipProjectLevel,
      )
      attachments.push(
        ...dependencies.toAttachments(
          conditionalRules,
          input.context,
          input.filePath,
        ),
      )
    }
  } catch (error) {
    dependencies.reportError(error)
  }

  return attachments
}
