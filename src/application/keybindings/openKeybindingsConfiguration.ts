export type KeybindingsConfigurationCreation =
  | 'created'
  | 'already-exists'

export type OpenKeybindingsConfigurationDependencies = {
  isEnabled(): boolean
  getConfigurationPath(): string
  createConfigurationFile(
    configurationPath: string,
  ): Promise<KeybindingsConfigurationCreation>
  openInEditor(configurationPath: string): { error?: string }
}

export type OpenKeybindingsConfigurationResult =
  | { kind: 'disabled' }
  | {
      kind: 'opened'
      configurationPath: string
      creation: KeybindingsConfigurationCreation
      editorError?: string
    }

export type OpenKeybindingsConfigurationUseCase =
  () => Promise<OpenKeybindingsConfigurationResult>

/** Create the keybindings configuration when absent, then open it for editing. */
export async function openKeybindingsConfiguration(
  dependencies: OpenKeybindingsConfigurationDependencies,
): Promise<OpenKeybindingsConfigurationResult> {
  if (!dependencies.isEnabled()) return { kind: 'disabled' }

  const configurationPath = dependencies.getConfigurationPath()
  const creation = await dependencies.createConfigurationFile(
    configurationPath,
  )
  const editorResult = dependencies.openInEditor(configurationPath)

  return {
    kind: 'opened',
    configurationPath,
    creation,
    ...(editorResult.error ? { editorError: editorResult.error } : {}),
  }
}
