import type { Command, LocalJSXCommandModule } from '../../types/command.js'

export type TasksCommandLoader = () => Promise<LocalJSXCommandModule>

const compatibilityTasksCommandLoader: TasksCommandLoader = () =>
  import('./tasks.js')

let loadTasksCommand: TasksCommandLoader = compatibilityTasksCommandLoader

/** Compose the lazy task dialog without coupling the command registry to it. */
export function configureTasksCommandLoader(loader: TasksCommandLoader): void {
  loadTasksCommand = loader
}

const tasks = {
  type: 'local-jsx',
  name: 'tasks',
  aliases: ['bashes'],
  description: 'List and manage background tasks',
  load: () => loadTasksCommand(),
} satisfies Command

export default tasks
