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

export type InstructionsLoadedHookInput = {
  hook_event_name: 'InstructionsLoaded'
  file_path: string
  memory_type: InstructionsMemoryType
  load_reason: InstructionsLoadReason
  globs?: string[]
  trigger_file_path?: string
  parent_file_path?: string
}

export type InstructionsLoadedHookDependencies<BaseInput extends object> =
  Readonly<{
    getSnapshotHooks(): readonly unknown[] | undefined
    getRegisteredHooks(): readonly unknown[] | undefined
    createBaseHookInput(): BaseInput
    executeHooks(input: {
      hookInput: BaseInput & InstructionsLoadedHookInput
      timeoutMs: number
      matchQuery: InstructionsLoadReason
    }): Promise<unknown>
    defaultTimeoutMs: number
  }>

/** Create the InstructionsLoaded availability and execution runtime. */
export function createInstructionsLoadedHookRuntime<BaseInput extends object>(
  dependencies: InstructionsLoadedHookDependencies<BaseInput>,
): InstructionsLoadedHookRuntime {
  function hasInstructionsLoadedHook(): boolean {
    const snapshotHooks = dependencies.getSnapshotHooks()
    if (snapshotHooks && snapshotHooks.length > 0) return true
    const registeredHooks = dependencies.getRegisteredHooks()
    return !!registeredHooks && registeredHooks.length > 0
  }

  async function executeInstructionsLoadedHooks(
    filePath: string,
    memoryType: InstructionsMemoryType,
    loadReason: InstructionsLoadReason,
    options?: InstructionsLoadedHookOptions,
  ): Promise<void> {
    const {
      globs,
      triggerFilePath,
      parentFilePath,
      timeoutMs = dependencies.defaultTimeoutMs,
    } = options ?? {}
    const hookInput = {
      ...dependencies.createBaseHookInput(),
      hook_event_name: 'InstructionsLoaded' as const,
      file_path: filePath,
      memory_type: memoryType,
      load_reason: loadReason,
      globs,
      trigger_file_path: triggerFilePath,
      parent_file_path: parentFilePath,
    }
    await dependencies.executeHooks({
      hookInput,
      timeoutMs,
      matchQuery: loadReason,
    })
  }

  return {
    hasInstructionsLoadedHook,
    executeInstructionsLoadedHooks,
  }
}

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
