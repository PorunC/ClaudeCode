export type WorkspaceTrustCommandDescriptor = {
  type: string
  loadedFrom?: string
  source?: string
  allowedTools?: readonly string[]
}

function allowsBash(
  command: WorkspaceTrustCommandDescriptor,
  bashToolName: string,
): boolean {
  return (
    command.allowedTools?.some(
      tool =>
        tool === bashToolName ||
        tool.startsWith(`${bashToolName}(`),
    ) ?? false
  )
}

export function hasWorkspaceSlashCommandBash(
  commands: readonly WorkspaceTrustCommandDescriptor[] | undefined,
  bashToolName: string,
): boolean {
  return (
    commands?.some(
      command =>
        command.type === 'prompt' &&
        command.loadedFrom === 'commands_DEPRECATED' &&
        (command.source === 'projectSettings' ||
          command.source === 'localSettings') &&
        allowsBash(command, bashToolName),
    ) ?? false
  )
}

export function hasWorkspaceSkillOrPluginBash(
  commands: readonly WorkspaceTrustCommandDescriptor[] | undefined,
  bashToolName: string,
): boolean {
  return (
    commands?.some(
      command =>
        command.type === 'prompt' &&
        (command.loadedFrom === 'skills' ||
          command.loadedFrom === 'plugin') &&
        (command.source === 'projectSettings' ||
          command.source === 'localSettings' ||
          command.source === 'plugin') &&
        allowsBash(command, bashToolName),
    ) ?? false
  )
}
