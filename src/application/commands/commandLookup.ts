import {
  type CommandIdentity,
  getCommandName,
} from '../../domain/commands/commandIdentity.js'

export function findCommand<Command extends CommandIdentity>(
  commandName: string,
  commands: readonly Command[],
): Command | undefined {
  return commands.find(
    command =>
      command.name === commandName ||
      getCommandName(command) === commandName ||
      command.aliases?.includes(commandName),
  )
}

export function hasCommand<Command extends CommandIdentity>(
  commandName: string,
  commands: readonly Command[],
): boolean {
  return findCommand(commandName, commands) !== undefined
}

export function getCommand<Command extends CommandIdentity>(
  commandName: string,
  commands: readonly Command[],
): Command {
  const command = findCommand(commandName, commands)
  if (!command) {
    throw ReferenceError(
      `Command ${commandName} not found. Available commands: ${commands
        .map(item => {
          const name = getCommandName(item)
          return item.aliases
            ? `${name} (aliases: ${item.aliases.join(', ')})`
            : name
        })
        .sort((a, b) => a.localeCompare(b))
        .join(', ')}`,
    )
  }

  return command
}
