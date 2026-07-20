import type { Command, LocalJSXCommandModule } from '../../types/command.js'

export type TasksCommandLoader = () => Promise<LocalJSXCommandModule>

let loadTasksCommand: TasksCommandLoader | undefined

/** Compose the lazy task dialog without coupling the command registry to it. */
export function configureTasksCommandLoader(loader: TasksCommandLoader): void {
  loadTasksCommand = loader
}

async function loadConfiguredTasksCommand(): Promise<LocalJSXCommandModule> {
  if (!loadTasksCommand) {
    throw new Error('Tasks command runtime was not configured')
  }
  return loadTasksCommand()
}

const tasks = {
  type: 'local-jsx',
  name: 'tasks',
  aliases: ['bashes'],
  description: 'List and manage background tasks',
  load: loadConfiguredTasksCommand,
} satisfies Command

export default tasks
