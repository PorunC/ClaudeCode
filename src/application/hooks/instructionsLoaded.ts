export type InstructionsLoadReason =
  | 'session_start'
  | 'nested_traversal'
  | 'path_glob_match'
  | 'include'
  | 'compact'

export type InstructionsMemoryType = 'User' | 'Project' | 'Local' | 'Managed'

export type InstructionsLoadedHookOptions = {
  globs?: string[]
  triggerFilePath?: string
  parentFilePath?: string
  timeoutMs?: number
}

export type InstructionsLoadedHookRuntime = Readonly<{
  hasInstructionsLoadedHook(): boolean
  executeInstructionsLoadedHooks(
    filePath: string,
    memoryType: InstructionsMemoryType,
    loadReason: InstructionsLoadReason,
    options?: InstructionsLoadedHookOptions,
  ): Promise<void>
}>

export type InstructionsLoadedHookRuntimeLoader =
  () => Promise<InstructionsLoadedHookRuntime>

export type EagerInstructionFile = Readonly<{
  path: string
  type: InstructionsMemoryType | 'AutoMem' | 'TeamMem'
  parent?: string
  globs?: string[]
}>

function isInstructionsMemoryType(
  type: EagerInstructionFile['type'],
): type is InstructionsMemoryType {
  return (
    type === 'User' ||
    type === 'Project' ||
    type === 'Local' ||
    type === 'Managed'
  )
}

/** Dispatch eager instruction-load notifications through an injected runtime. */
export async function dispatchEagerInstructionsLoadedHooks(
  files: readonly EagerInstructionFile[],
  eagerLoadReason: InstructionsLoadReason,
  loadRuntime: InstructionsLoadedHookRuntimeLoader,
): Promise<void> {
  const runtime = await loadRuntime()
  if (!runtime.hasInstructionsLoadedHook()) return

  for (const file of files) {
    if (!isInstructionsMemoryType(file.type)) continue
    void runtime.executeInstructionsLoadedHooks(
      file.path,
      file.type,
      file.parent ? 'include' : eagerLoadReason,
      {
        globs: file.globs,
        parentFilePath: file.parent,
      },
    )
  }
}
