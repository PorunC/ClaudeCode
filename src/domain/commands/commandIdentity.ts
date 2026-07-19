export type CommandIdentity = {
  name: string
  aliases?: readonly string[]
  userFacingName?: () => string
}

/** Resolve the user-visible command name without reading runtime state. */
export function getCommandName(command: CommandIdentity): string {
  return command.userFacingName?.() ?? command.name
}
